---
name: robotready
description: Checks an ESP32 robot or gadget on paper before it is switched on (power supply, motors, wires and pins together), chooses the pins, lists every wire, writes a test program, and runs Arduino code on a pretend ESP32. Use when somebody plans or wires something with an ESP32, ESP32-S3 or ESP32-C3, asks which pins or which supply to use, why an ESP32 restarts or a motor or servo does not move, or wants to try an ESP32 Arduino sketch without the board.
license: MIT (program); board data in shelf.json CC BY-SA 3.0, from the Adafruit Fritzing Library and Fritzing parts
---

# RobotReady

The rules, currents and pins come from the files next to this one. Use them; do not answer pins or currents from memory.

## Always

- This is no proof that a robot is safe. It sees numbers, not the real wires. Say so, and ask the person to compare every real wire with the list, power off, before the first switch-on.
- Tell every line marked STOP first. Do not call the robot ready while one is left.
- Say which currents are guesses (parts of the big list say "guess for its kind" or "usual value of this chip, not looked up") and ask for the data sheet of the real part.
- Household current, lithium cells without a protection board, or anything that can hurt: send the person to an adult who knows electronics.
- Answer with pins the first time. If something is not said (which fan, which charger), take the usual thing, run `check`, give the wire list, and say in one line what you assumed and what would change it. Do not send only questions back, and never write "any free pin": the check chooses the number.

## With a terminal (needs Node 18 or newer; no internet, except for `--fetch`)

1. Find the parts: `node robotready.js parts servo`, `node robotready.js parts bmp280`. Boards and supplies: `node robotready.js boards`. Never invent an id.
2. Write the robot as JSON:

```json
{"board":"s3","power":"a4","motorsFrom":"own","wifi":true,
 "parts":[{"id":"sg90","n":2},{"id":"oled","n":1},{"id":"own","n":1,"name":"Pump","ma":[0,200,500],"out":1,"in":0,"motor":true}],
 "pins":{}}
```

   Pins the person already uses go into `pins`, as `"part.unit.wire": number`. Part and unit count from 0, so `"0.1.signal": 9` is the second servo. Empty ones are chosen. If a part shows `to choose with "use"`, add only the wires that will be connected, `"use":{"cs":"o"}` (o the ESP32 sends, i it listens, a analog).
3. `node robotready.js check robot.json` gives the faults, the current, the wire list and a link that shows the robot in 3D. `--bn` answers in Bangla.
4. `node robotready.js program robot.json` writes a test program, one part after the other.
5. `node robotready.js run robot.json my.ino 5` runs the person's own program for 5 pretend seconds and prints the serial monitor, mistakes with their line, and where program and wires disagree. "The pretend board does not know this" is not a mistake of the program. Read the `NOTE` lines as faults: there the program and the wires disagree (wrong pins, a screen drawn without a colour). `run` also shows what stands on every screen.

Two supplies (often the answer to a STOP about current): `"motorsFrom":"two","power2":"a2"`. The grounds are joined, the two pluses never.

A phone charger as supply: the parts take 5 V from a USB breakout board or a screw-terminal adapter, not through the USB socket of the ESP32 board, which is too thin for motors. Before USB of a computer is plugged in, the plus of the charger comes off the 5V pin.

Libraries: `run robot.json my.ino 5 --fetch` gets every library the program names from the Arduino library manager (downloads.arduino.cc, about 10,800 libraries) and runs its real code. Ask the person before the first fetch. `--real` takes the real library even where the board has its own small version: use it when a function is missing. `libraries dallas` looks in the list. Many libraries work, not all: some need registers of another chip.

What the robot can do: a microphone gives loudness, pitch and pace, not feelings; say so. The feeling kit (`mood robot.json`, parts `max30102`, `gsr` and `ics43434` or `mic`) compares pulse and skin with the person's own quiet times of the last ten minutes, the voice with the usual voice, and learns the person's own words. Say what it is: a guess of "calm" or "worked up", never which feeling and never what somebody thinks. The voice part was right in 88 of 100 answers on 238 recordings of 20 actors (it answered 182 times); pulse and skin, on watch records of 33 people it had not learned from, found 64 of 100 stress moments, 7 wrongly called calm, the rest "cannot tell"; the parts themselves were not tried on people. Only for oneself or with a yes, not medical, no judging of others. Hearing words needs a voice module (`vox`) or a service on a computer.

After changing a pin or a part, run `check` again before you answer.

## Without a terminal (a chat that cannot run code)

Make a link and let the page do the check: `https://tirbik-apps.github.io/RobotReady/#` followed by the robot JSON in URL encoding. Leave `pins` empty; the person presses "Choose empty pins for me". 

- The supply: take the one the person has. If it is not in the list, take the next smaller one, never a bigger one. A phone charger gives what is printed on it for 5 V.
- `"motorsFrom"`: `own` (straight from the supply, the usual way), `two` (a second supply, then also `"power2"`), `board` (through a pin of the board: wrong for motors, only to show the fault).
- A thing that is not in the list (a fan, a pump) goes in as `{"id":"own","n":1,"name":"Fan","ma":[0,150,300],"out":0,"in":0,"motor":true}`: `ma` is resting, usual, worst, `out` the pins it listens to, `in` the pins it answers on. Behind a relay or driver it has `out` 0. Do not leave it out: then its current is missing. Say that you guessed the current.
- Screens: an OLED with 4 pins (GND, VCC, SCL, SDA) is `oled`. One with 7 pins (CS, DC, RES) speaks SPI and is another part.
- The page shows the result on top (red is a fault), the faults under "Check", the wire list under "Wires". The person can send you its link: the pins stand in it, URL-encoded, under `pins`.

Safe ids:

- board: `esp32`, `s3`, `c3`. power: @POWER@.
- parts: @PARTS@.

The page leaves out what it does not know, so ask the person to compare its list of parts with yours. Say plainly that you did not check the robot yourself. The page is the check.

Start a new line after `void loop() {` and `void setup() {`: the Arduino IDE refuses the function when `static` (or FastLED's `EVERY_N_...`) stands in that same line.

Bluetooth LE: `BLEDevice.h` exists only up to version 3.3.13 of the ESP32 boards package. Version 4.0.0 (November 2026) has a different BLE library, which this checker does not know. Say so when a program needs BLE.
