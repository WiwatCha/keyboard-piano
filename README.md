# 🎹 Keyboard Piano · เปียโนคีย์บอร์ด

เล่นเปียโนในเบราว์เซอร์ด้วย **คีย์บอร์ดคอมพิวเตอร์** (โน้ตบุ๊ก, USB-A/USB-C, Bluetooth), **จอสัมผัส** หรือ **คีย์บอร์ด MIDI** — ไม่มีโฆษณา ไม่ต้องสมัคร และ **ใช้งานออฟไลน์ได้** (ติดตั้งเป็นแอปได้)

Play piano in the browser with your computer keyboard, a touch screen or any MIDI keyboard. Installable PWA, works offline.

## วิธีเล่น / How to play

| ปุ่ม / Key | ทำอะไร / Action |
|---|---|
| `Z X C V B N M` | โน้ตขาวอ็อกเทฟล่าง (C–B) / white keys, lower octave |
| `S D G H J` | คีย์ดำอ็อกเทฟล่าง / black keys, lower octave |
| `Q W E R T Y U I O P [ ]` | โน้ตขาวอ็อกเทฟบน / white keys, upper octave |
| `2 3 5 6 7 9 0 =` | คีย์ดำอ็อกเทฟบน / black keys, upper octave |
| `←` `→` | เลื่อนอ็อกเทฟ / shift octave |
| `Space` (กดค้าง / hold) | แป้นค้างเสียง / sustain pedal |

- ใช้ตำแหน่งปุ่มจริง จึงเล่นได้แม้แป้นพิมพ์อยู่ในโหมดภาษาไทย / Uses physical key positions, so it works with a Thai (or any) keyboard layout.
- MIDI: กดปุ่ม **MIDI** หนึ่งครั้งเพื่ออนุญาต รองรับความแรง (velocity) และแป้นเหยียบ sustain (CC64) — ใช้ Chrome หรือ Edge (Safari ยังไม่รองรับ Web MIDI)

## Tech

Plain HTML/CSS/JS, no build step. Web Audio API (`latencyHint: 'interactive'`) with sampled piano, Web MIDI API, service worker cache for offline use.

## Credits

Piano samples: [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, CC-BY 3.0 (MP3 set from [Tonejs/audio](https://github.com/Tonejs/audio)).
