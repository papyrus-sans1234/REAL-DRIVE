
export function createSoundtrack() {
    const audio = new Audio();

    // PUT YOUR SOUNDTRACK FILENAME HERE LATER
    audio.src = "./DETERMINATION_OVERDRIVE (1)";

    audio.loop = true;
    audio.volume = 0.4;
    audio.preload = "auto";

    async function start() {
        try {
            await audio.play();
        } catch (error) {
            console.warn("Soundtrack could not start:", error);
        }
    }

    function stop() {
        audio.pause();
    }

    function toggleMute() {
        audio.muted = !audio.muted;
        return audio.muted;
    }

    function setVolume(value) {
        audio.volume = Math.max(0, Math.min(1, value));
    }

    function destroy() {
        audio.pause();
        audio.currentTime = 0;
    }

    return {
        start,
        stop,
        toggleMute,
        setVolume,
        destroy,

        getAudio() {
            return audio;
        }
    };
}
