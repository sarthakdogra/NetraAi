import pytest
from backend.models import AnalysisResult

def test_analysis_result_schema():
    data = {
        "timestamp": "12:00:00",
        "description": "test description",
        "objects": ["person", "laptop"],
        "image_b64": "base64string",
        "is_scene_change": True
    }
    result = AnalysisResult(**data)
    assert result.description == "test description"
    assert result.is_scene_change is True
