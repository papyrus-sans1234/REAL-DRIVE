
export function createSoundtrack() {
    const audio = new Audio("./DETERMINATION_OVERDRIVE%20(1).mp3");

    audio.loop = true;
    audio.volume = 0.5;
    audio.preload = "auto";

    audio.addEventListener("canplay", () => {
        console.log("SOUNDTRACK LOADED!");
    });

    audio.addEventListener("error", () => {
        console.error(
            "SOUNDTRACK ERROR:",
            audio.error,
            audio.currentSrc
        );
    });

    async function start() {
        try {
            await audio.play();
            console.log("SOUNDTRACK PLAYING!");
        } catch (error) {
            console.error("PLAYBACK FAILED:", error);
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
        destroy
    };
}
