import logging
import os
from pathlib import Path
from dotenv import load_dotenv
load_dotenv()
from fastapi import FastAPI, Request, WebSocket, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from backend.database import store
from backend.orchestrator.service import analyze, rules
from backend.agents.team import configured
from backend.vision.pipeline import process_frame
from backend.video.socket import frame_socket

logging.basicConfig(level=logging.INFO)
log=logging.getLogger('clashmind')
app=FastAPI(title='ClashMind War Room',version='1.0.0')
origins=os.getenv('CORS_ORIGINS','http://localhost:5173,http://127.0.0.1:5173').split(',')
app.add_middleware(CORSMiddleware,allow_origins=origins,allow_methods=['GET','POST','PUT'],allow_headers=['Content-Type'])
ROOT=Path(__file__).resolve().parents[2]

@app.middleware('http')
async def limit_body(request: Request, call_next):
    # Bind this single-user MVP to loopback. Do not expose without authentication.
    if request.url.path.startswith('/api/'):
        body=await request.body()
        if len(body)>4_000_000:
            from fastapi.responses import JSONResponse
            return JSONResponse({'detail':'Request exceeds 4 MB'},status_code=413)
    return await call_next(request)

@app.get('/api/health')
def health():
    return {'ok':True,'backend':'Python FastAPI','ai':configured(),'vision':bool(os.getenv('YOLO_WEIGHTS') or (os.getenv('AI_API_KEY') and os.getenv('VISION_MODEL'))),'websocket':True}

@app.get('/api/state')
def state():
    return store.get_state()

@app.put('/api/state')
async def put_state(value: dict):
    try:
        if not isinstance(value.get('army'),dict) or not isinstance(value.get('village'),dict):
            raise ValueError('Player state needs army and village objects')
        await rules('army',value['army'])
        await rules('schedule',value['village'])
        store.save_state(value)
        return {'saved':True}
    except ValueError as e:
        raise HTTPException(400,str(e))

@app.get('/api/history')
def get_history():
    return store.history()

@app.post('/api/analyze')
async def post_analyze(value: dict):
    try:
        result=await analyze(value)
        store.save_analysis(result)
        return result
    except (ValueError,KeyError,TypeError) as e:
        raise HTTPException(400,str(e))

@app.post('/api/schedule')
async def schedule(value: dict):
    try:
        return await rules('schedule',value)
    except ValueError as e:
        raise HTTPException(400,str(e))

@app.post('/api/army/check')
async def check_army(value: dict):
    try:
        return await rules('army',value)
    except ValueError as e:
        raise HTTPException(400,str(e))

@app.post('/api/frame')
async def frame(value: dict):
    try:
        return await process_frame(value)
    except Exception:
        log.warning('Frame processing failed; raw frames and secrets are not logged')
        raise HTTPException(400,'Frame could not be processed. Check image format and model configuration.')

@app.websocket('/api/frames')
async def frames(socket: WebSocket):
    origin=socket.headers.get('origin')
    if origin and origin not in origins and origin not in ['http://localhost:8000','http://127.0.0.1:8000']:
        await socket.close(code=1008)
        return
    await frame_socket(socket)

app.mount('/shared',StaticFiles(directory=ROOT/'shared'),name='shared')
app.mount('/assets',StaticFiles(directory=ROOT/'assets'),name='assets')
app.mount('/frontend/public',StaticFiles(directory=ROOT/'frontend'/'public'),name='preview')
@app.get('/')
def index():
    return FileResponse(ROOT/'frontend'/'public'/'index.html')
