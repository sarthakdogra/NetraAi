import pytest
import numpy as np
from backend.blip_module import describe_scene

def test_describe_scene():
    dummy_frame = np.zeros((480, 640, 3), dtype=np.uint8)
    # The output might be some generic description like 'a black square' or 'a close up of a black background'
    desc = describe_scene(dummy_frame)
    assert isinstance(desc, str)
    assert len(desc) > 0
