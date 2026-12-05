import base64
import os
from pathlib import Path
import cv2
import numpy as np
import httpx
from pydantic import BaseModel, Field, field_validator

LABELS = {'Town Hall','Inferno Tower','Scattershot','Air Defense','Air Sweeper','Monolith','Firespitter','Ricochet Cannon','Multi-Archer Tower','Eagle Artillery','X-Bow','Wizard Tower','Enemy Archer Queen','Enemy Barbarian King','Clan Castle','Wall','Other'}
class Detection(BaseModel):
    label: str
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    confidence: float = Field(ge=0, le=1)
    @field_validator('label')
    @classmethod
    def label_known(cls, value):
        if value not in LABELS:
            raise ValueError('Unsupported defense label')
        return value
class VisionOutput(BaseModel):
    objects: list[Detection] = Field(default_factory=list, max_length=100)
    summary: str = Field(max_length=1500)

_detector = None
def local_detector():
    global _detector
    weights = os.getenv('YOLO_WEIGHTS','')
    if not weights or not Path(weights).is_file():
        return None
    if _detector is None:
        from ultralytics import YOLO
        _detector = YOLO(weights)
    return _detector

async def process_frame(data: dict):
    raw = data.get('image', '')
    if not isinstance(raw,str) or len(raw)>3_800_000 or not raw.startswith(('data:image/jpeg;base64,','data:image/png;base64,')):
        raise ValueError('Expected a JPEG or PNG data URL under 3.8 MB')
    binary = base64.b64decode(raw.split(',',1)[1], validate=True)
    frame = cv2.imdecode(np.frombuffer(binary,dtype=np.uint8),cv2.IMREAD_COLOR)
    if frame is None or frame.shape[0]*frame.shape[1]>8_000_000:
        raise ValueError('Invalid or oversized image')
    h,w=frame.shape[:2]
    gray=cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY)
    output={'objects':[], 'status':'manual_required','provenance':'none',
            'summary':'No defense detector configured. Manually mark visible structures.',
            'metrics':{'width':w,'height':h,'sharpness':round(float(cv2.Laplacian(gray,cv2.CV_64F).var()),2)}}
    detector=local_detector()
    if detector is not None:
        result=detector.predict(frame,verbose=False,conf=.35)[0]
        for i,box in enumerate(result.boxes):
            label=result.names[int(box.cls[0])]
            if label not in LABELS:
                continue
            x1,y1,x2,y2=map(float,box.xyxy[0])
            output['objects'].append({'id':f'yolo-{i}','label':label,'x':(x1+x2)/2/w,'y':(y1+y2)/2/h,'confidence':float(box.conf[0]),'status':'yolo'})
        output.update(status='unconfirmed',provenance='custom_yolo',summary='Custom-model detections are suggestions. Confirm each visible building.')
    elif data.get('requestVision') and os.getenv('AI_API_KEY') and os.getenv('VISION_MODEL'):
        prompt=('Locate only clearly visible Clash of Clans structures. Return JSON: {objects:[{label,x,y,confidence}],summary}. '
                'x,y are center coordinates normalized 0..1 in the entire supplied image. Allowed labels: '+', '.join(sorted(LABELS))+'. '
                'Do not infer hidden traps, ranges, levels, troop tracks or account state. Omit uncertain buildings. Confidence is a model estimate, not calibrated.')
        async with httpx.AsyncClient(timeout=25) as client:
            response=await client.post(os.getenv('AI_BASE_URL','https://api.openai.com/v1').rstrip('/')+'/chat/completions',
                headers={'Authorization':'Bearer '+os.environ['AI_API_KEY']},
                json={'model':os.environ['VISION_MODEL'],'response_format':{'type':'json_object'},'messages':[{'role':'user','content':[{'type':'text','text':prompt},{'type':'image_url','image_url':{'url':raw}}]}]})
            response.raise_for_status()
            parsed=VisionOutput.model_validate_json(response.json()['choices'][0]['message']['content'])
            output.update(objects=[{**o.model_dump(),'id':f'vision-{i}','status':'vision'} for i,o in enumerate(parsed.objects)],status='unconfirmed',provenance='vision_model',summary=parsed.summary+' Confirm all suggestions before planning.')
    if os.getenv('ENABLE_OCR','false').lower()=='true':
        try:
            import pytesseract
            # Limit to plausible battle HUD regions; raw text is always unconfirmed.
            top=gray[:max(1,h//4),:]
            text=pytesseract.image_to_string(top,config='--psm 11',timeout=3)
            output['ocr']={'text':text[:1000],'status':'unconfirmed','region':'top quarter of frame'}
        except Exception:
            output['ocr']={'status':'unavailable','message':'Install and configure Tesseract and pytesseract.'}
    return output
