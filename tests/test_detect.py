import pytest
import numpy as np
from backend.detect import detect_objects, get_bounding_boxes

def test_detect_objects():
    # Create a dummy image (black square)
    dummy_frame = np.zeros((480, 640, 3), dtype=np.uint8)
    
    # Run detection (should be empty but not throw error)
    objs = detect_objects(dummy_frame)
    assert isinstance(objs, list)

def test_get_bounding_boxes():
    dummy_frame = np.zeros((480, 640, 3), dtype=np.uint8)
    boxes = get_bounding_boxes(dummy_frame)
    assert isinstance(boxes, list)
