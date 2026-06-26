from pydantic import BaseModel
from typing import List, Optional

class AnalysisResult(BaseModel):
    timestamp: str
    description: str
    objects: List[str]
    image_b64: str
    is_scene_change: Optional[bool] = False
