from app.labelreader import LabelReading, check_plausible, parse_ekor, parse_kg, parse_size


def test_parse_size():
    assert parse_size("0.9") == 0.9 and parse_size(".8") == 0.8 and parse_size("09") == 0.9
    assert parse_size("0.4") is None and parse_size("") is None


def test_parse_kg():
    assert parse_kg("23.76") == 23.76 and parse_kg("2376") == 23.76
    assert parse_kg("24") == 24.0 and parse_kg("24.00") == 24.0
    assert parse_kg("2.26") is None and parse_kg("") is None


def test_parse_ekor():
    assert parse_ekor("25") == 25 and parse_ekor("2 5") == 25
    assert parse_ekor("") is None and parse_ekor("250") is None


def test_plausibility_flags_mismatch():
    ok = LabelReading(size=0.9, kg=24.16, ekor=25)
    check_plausible(ok, gross=24.29)
    assert ok.flags == []
    bad = LabelReading(size=0.9, kg=12.0, ekor=25)
    check_plausible(bad)
    assert bad.flags
    wrong_gross = LabelReading(size=0.9, kg=24.16, ekor=25)
    check_plausible(wrong_gross, gross=23.0)
    assert wrong_gross.flags


def test_vision_path_validates_and_flags():
    import numpy as np
    from app.labelreader import read_label

    class Fake:
        reads_whole_label = True
        def __init__(self, data): self.data = data
        def read_whole(self, img): return self.data

    img = np.zeros((50, 50, 3), np.uint8)
    good = read_label(img, Fake({"size": 0.9, "kg": 24.16, "ekor": 25, "unsure": []}), gross=24.29)
    assert (good.size, good.kg, good.ekor, good.flags) == (0.9, 24.16, 25, [])
    bad = read_label(img, Fake({"size": 0.7, "kg": 99, "ekor": None, "unsure": ["kg"]}))
    assert bad.size is None and bad.kg is None and bad.ekor is None and len(bad.flags) >= 3

    class Broken:
        reads_whole_label = True
        def read_whole(self, img): raise RuntimeError("no key")
    assert "unavailable" in read_label(img, Broken()).flags[0]


def test_parse_json_tolerates_fences_and_chatter():
    from app.labelreader import _parse_json
    assert _parse_json('```json\n{"size": 0.9, "kg": 24.1, "ekor": 25, "unsure": []}\n```')["kg"] == 24.1
    assert _parse_json('Here you go: {"size": null, "kg": null, "ekor": 25, "unsure": ["kg"]} thanks')["ekor"] == 25
