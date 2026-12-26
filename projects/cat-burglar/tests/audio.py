"""Render short in-game sound effects through the browser's offline Web Audio graph.

No waveform files or music are saved. This tests the actual synthesizer source
with an offline destination and checks finite samples, peak and silence.
"""

from browser import ROOT, launch, parser, sync_playwright

# Replace only the output device. Leave the synthesizer, event handling and
# envelopes as supplied by the production module.
HARNESS = """
    const events = [
        'tap','shop','warn','call','duck','paper','leap','land','bounce',
        'enter','basket','out','pose','danger','paired','posed','second',
        'restock','win','timeout','caught','muted'
    ]
    const results = []
    window.AudioContext = function() {
        return new OfflineAudioContext(1, 36000, 44100)
    }
    for (const event of events) {
        const sound = new Foley()
        sound.unlock()
        if (!sound.audio) throw Error('Failed to create audio context')
        if (event==='muted') sound.enabled=false
        if (event==='duck'||event==='paper') sound.play('smack',{toy:{kind:event}})
        else sound.play(event==='muted'?'call':event,{speed:3.5})
        const samples = (await sound.audio.startRendering()).getChannelData(0)
        let peak=0, energy=0, tail=0
        for (let i=0; i<samples.length; ++i) {
            const a = Math.abs(samples[i])
            peak=Math.max(peak,a)
            energy+=a*a
            if (i>33100) tail=Math.max(tail,a)
        }
        results.push({event, peak, rms:Math.sqrt(energy/samples.length), tail})
    }
    return results
"""


def run(args):
    source = (ROOT / "src/sound.mjs").read_text(encoding="utf-8")
    with sync_playwright() as pw:
        b = launch(pw, args.engine)
        try:
            page = b.new_page(offline=True)
            program = "async () => {\n" + source.replace("export class ", "class ") + HARNESS + "\n}"
            data = page.evaluate(program)
            for item in data:
                if item["event"] == "muted":
                    assert item["peak"] == 0, item
                else:
                    assert item["rms"] > 0.0001 and item["peak"] < 1 and item["tail"] < 0.00001, item
            print(
                args.engine,
                b.version,
                len(data) - 1,
                "effects, peak",
                round(max(d["peak"] for d in data), 3),
                "and mute passed",
            )
        finally:
            b.close()


if __name__ == "__main__":
    run(parser().parse_args())
