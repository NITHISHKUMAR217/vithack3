import asyncio
import json
from fastapi import WebSocket, WebSocketDisconnect
from backend.vision.pipeline import process_frame

async def frame_socket(socket: WebSocket):
    await socket.accept()
    try:
        while True:
            # Sequential request/reply provides backpressure. No unbounded frame queue.
            raw=await socket.receive_text()
            if len(raw)>4_000_000:
                await socket.close(code=1009)
                return
            data=json.loads(raw)
            result=await asyncio.wait_for(process_frame(data),35)
            await socket.send_json(result)
    except WebSocketDisconnect:
        pass
    except Exception:
        await socket.send_json({'status':'error','summary':'Frame processing failed. Try a smaller frame or review provider configuration.'})
        await socket.close(code=1011)
