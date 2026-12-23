"""Озвучка реплик нейроголосом Microsoft (нужен интернет):  pip install edge-tts  &&  python tools/make_voices.py"""
import asyncio, json, pathlib
import edge_tts

PUBLIC = pathlib.Path(__file__).resolve().parent.parent / "frontend" / "public" / "audio"
# говорящий -> (голос, высота, скорость)
VOICES = {"Моро": ("ru-RU-DmitryNeural", "-18Hz", "-8%"), "Верне": ("ru-RU-DmitryNeural", "-8Hz", "-15%"),
          "Бык": ("ru-RU-DmitryNeural", "-12Hz", "+0%"), "Сова": ("ru-RU-DmitryNeural", "+10Hz", "+5%"),
          "Кукловод": ("ru-RU-DmitryNeural", "-25Hz", "-12%")}
NARRATOR = ("ru-RU-SvetlanaNeural", "+0Hz", "-5%")

async def main():
    (PUBLIC / "voice").mkdir(parents=True, exist_ok=True)
    for i, line in enumerate(json.loads((PUBLIC / "lines.json").read_text(encoding="utf-8"))):
        voice, pitch, rate = next((v for k, v in VOICES.items() if line["who"].startswith(k) or k in line["who"]), None) or (
            ("ru-RU-DmitryNeural", "+0Hz", "+0%") if line["who"] else NARRATOR)
        await edge_tts.Communicate(line["text"], voice, pitch=pitch, rate=rate).save(str(PUBLIC / "voice" / f"{i}.mp3"))
        print(i, line["who"], line["text"])

asyncio.run(main())
