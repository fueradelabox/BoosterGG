import cv2
import numpy as np
from PIL import Image, ImageSequence

webp_path = "/Users/fvicencio/.gemini/antigravity/brain/c53189c8-bc33-4664-8078-f71f95484884/booster_demo_final_v3_chatbot_1771436784252.webp"
mp4_path = "/Users/fvicencio/Desktop/Booster_2.0_Demo.mp4"

print(f"Opening {webp_path}...")
try:
    with Image.open(webp_path) as im:
        width, height = im.size
        # Browser recordings are usually around 10-30 fps. Let's assume 10 for safety or check duration.
        fps = 10 
        
        # Initialize VideoWriter
        fourcc = cv2.VideoWriter_fourcc(*'mp4v')
        out = cv2.VideoWriter(mp4_path, fourcc, fps, (width, height))
        
        frame_count = 0
        for frame in ImageSequence.Iterator(im):
            # Convert PIL image to OpenCV format (RGB -> BGR)
            frame = frame.convert('RGB')
            opencv_frame = np.array(frame)
            opencv_frame = cv2.cvtColor(opencv_frame, cv2.COLOR_RGB2BGR)
            
            out.write(opencv_frame)
            frame_count += 1
            if frame_count % 50 == 0:
                print(f"Processed {frame_count} frames...")
                
        out.release()
        print(f"Successfully converted {frame_count} frames to {mp4_path}")

except Exception as e:
    print(f"Error: {e}")
