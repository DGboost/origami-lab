import React, { useEffect, useId, useMemo, useState } from "react";
import { useEventCallback } from "@mui/material/utils";
import { alpha } from "@mui/material/styles";
import { Box, Button, Dialog, IconButton, NativeSelect, Slider, Tooltip, Typography, useMediaQuery } from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import VolumeUpRoundedIcon from "@mui/icons-material/VolumeUpRounded";
import VolumeOffRoundedIcon from "@mui/icons-material/VolumeOffRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import SkipNextRoundedIcon from "@mui/icons-material/SkipNextRounded";
import SkipPreviousRoundedIcon from "@mui/icons-material/SkipPreviousRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import RepeatOneRoundedIcon from "@mui/icons-material/RepeatOneRounded";
import PaperView, { CameraControls } from "./PaperView";
import LessonList, { lessonPdfDownload } from "./LessonList";
import type { Lesson } from "./lessons";
import { usePaperCamera } from "./usePaperCamera";

const stepNotes = [523, 659, 784, 1047];
let audio: AudioContext | undefined;

async function playChime(step: number) {
  if (!window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") await audio.resume();
  } catch {
    // Audio can be disabled by the browser; the lesson still runs silently.
    return;
  }
  const ctx = audio;
  const tone = ctx.createOscillator();
  const volume = ctx.createGain();
  const start = ctx.currentTime;
  tone.frequency.value = stepNotes[step % stepNotes.length];
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + 1.2);
  tone.connect(volume).connect(ctx.destination);
  tone.start(start);
  tone.stop(start + 1.25);
}

// Each frame already supplies the exact position; MUI transitions would trail the paper.
const noTransition = { style: { transition: "none" } };
const progressSlots = { track: noTransition, thumb: noTransition };

export default function OrigamiWorkspace() {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [paper, setPaper] = useState<Lesson["paper"] | null>(null);
  if (!lesson) return <LessonList paper={paper} onPaperChange={setPaper} onSelect={setLesson} />;
  const onBack = () => setLesson(null);
  return (
    <Dialog open fullScreen onClose={onBack} aria-labelledby={`${lesson.id}-title`}
      PaperProps={{ sx: {
        overflow: "hidden",
        // The theme's MuiDialog.paper override adds a border/radius/shadow; win with the fullScreen class specificity.
        "&.MuiDialog-paperFullScreen": { border: 0, borderRadius: 0, boxShadow: "none" },
        background: (theme) => theme.palette.mode === "dark"
          ? "radial-gradient(ellipse at 50% 35%, #344953, #1c2b35)"
          : "radial-gradient(ellipse at 50% 35%, #f1f7f6, #d9e7e9)",
      } }}>
      <LessonPlayer lesson={lesson} onBack={onBack} />
    </Dialog>
  );
}

function LessonPlayer({ lesson, onBack }: { lesson: Lesson; onBack: () => void }) {
  const { steps, preparation, title, id, pattern } = lesson;
  const lastIndex = steps.length - 1;
  const [fold, setFold] = useState({ index: 0, fraction: 0 });
  const [repeatRequested, setRepeat] = useState(false);
  const [{ speed, sound }, setControls] = useState({ speed: 1, sound: false });
  const [playback, setPlayback] = useState<{ index: number; from: number } | null>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const repeat = repeatRequested && !reducedMotion;
  const camera = usePaperCamera();
  const { preset, selectPreset, zoom, zoomBy, reset: resetCamera } = camera;
  const hintId = useId();
  const { index, fraction } = fold;
  const position = index + fraction;
  const playing = playback !== null;
  const finished = index === lastIndex && fraction === 1;
  const atStart = index === 0 && fraction === 0;
  const checkpoint = atStart ? preparation
    : fraction === 0 && index > 0 ? steps[index - 1].checkpoint
    : finished ? steps[index].checkpoint
    : "";
  const getRepeat = useEventCallback(() => repeat);

  useEffect(() => {
    if (!playback) return;
    const pause = () => setPlayback(null);
    if (reducedMotion) {
      pause();
      return;
    }

    const { index: foldIndex, from } = playback;
    let lastNow: number | undefined;
    let local = from;
    let frame: number;
    const tick = (now: number) => {
      if (lastNow !== undefined) local += (now - lastNow) * speed / 3000;
      lastNow = now;
      if (local >= 1) {
        if (sound) playChime(foldIndex);
        if (getRepeat()) {
          local %= 1;
          setFold({ index: foldIndex, fraction: local });
          frame = requestAnimationFrame(tick);
          return;
        }
        setFold(foldIndex < lastIndex ? { index: foldIndex + 1, fraction: 0 } : { index: foldIndex, fraction: 1 });
        pause();
      } else {
        setFold({ index: foldIndex, fraction: local });
        frame = requestAnimationFrame(tick);
      }
    };
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [playback, reducedMotion, speed, sound, lastIndex, getRepeat]);

  const changeControls = useEventCallback((newSpeed: number, newSound: boolean) => {
    // A changed clock must start from the displayed pose, not the start of the fold.
    if (playback) setPlayback({ ...playback, from: fraction });
    setControls({ speed: newSpeed, sound: newSound });
    if (newSound && !sound) playChime(0);
  });

  const seek = useEventCallback((value: number) => {
    setPlayback(null);
    setFold(current => ({ ...current, fraction: value }));
  });

  const goPrevious = useEventCallback(() => {
    setPlayback(null);
    setFold(current => current.fraction > 0
      ? { index: current.index, fraction: 0 }
      : { index: Math.max(0, current.index - 1), fraction: 0 });
  });

  const goNext = useEventCallback(() => {
    setPlayback(null);
    setFold(current => current.index < lastIndex
      ? { index: current.index + 1, fraction: 0 }
      : { index: lastIndex, fraction: 1 });
  });

  const toggleRepeat = useEventCallback(() => setRepeat(value => !value));

  const togglePlay = useEventCallback(() => {
    if (playback) setPlayback(null);
    else if (reducedMotion) {
      if (finished) return;
      setFold(index < lastIndex ? { index: index + 1, fraction: 0 } : { index: lastIndex, fraction: 1 });
      if (sound) playChime(index);
    } else if (!finished || repeat) {
      setPlayback({ index, from: fraction === 1 ? 0 : fraction });
    }
  });

  // Only the paper and scrubber need to render on every animation frame.
  const dockHeader = useMemo(() => {
    const downloadLabel = id === "giraffe" ? "완성 모양 저장 (.fold)" : "전개도 저장 (.fold)";
    const pdf = lessonPdfDownload({ id, title });
    const restart = () => {
      setPlayback(null);
      setFold({ index: 0, fraction: 0 });
      setRepeat(false);
      resetCamera();
    };
    return (
      <Box sx={{ gridArea: "header", display: "flex", alignItems: "center", gap: { xs: 0.25, sm: 0.5, md: 0.75 },
        minWidth: 0,
        "& .MuiIconButton-root": { width: 44, height: 44 },
        "& .MuiButton-root": { minHeight: 44, px: { xs: 1, sm: 1.25 }, whiteSpace: "nowrap" } }}>
        <Button color="inherit" aria-label="레슨 목록" onClick={onBack} sx={{ minWidth: 44, gap: 0.75 }}>
          <ArrowBackRoundedIcon fontSize="small" />
          <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>레슨 목록</Box>
        </Button>
        <Typography id={`${id}-title`} component="h2" sx={{ flex: "1 1 auto", minWidth: 0,
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: { xs: 15, sm: 17 }, fontWeight: 700 }}>
          {title}
        </Typography>
        <Tooltip title={downloadLabel}>
          <IconButton component="a" download={`${id}.fold`} aria-label={downloadLabel}
            href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(pattern))}`}>
            <DownloadRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="PDF 설명서 다운로드">
          <IconButton component="a" href={pdf.href} download={pdf.download} aria-label={pdf.label}>
            <PictureAsPdfRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={sound ? "효과음 끄기" : "효과음 켜기"}>
          <IconButton aria-label="효과음" aria-pressed={sound} color={sound ? "primary" : "default"}
            onClick={() => changeControls(speed, !sound)}>
            {sound ? <VolumeUpRoundedIcon fontSize="small" /> : <VolumeOffRoundedIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
        <Button color="inherit" aria-label="처음부터" onClick={restart} sx={{ minWidth: 44, gap: 0.75 }}>
          <RestartAltRoundedIcon fontSize="small" />
          <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>처음부터</Box>
        </Button>
      </Box>
    );
  }, [sound, speed, changeControls, onBack, id, title, pattern, resetCamera]);

  const speedControl = useMemo(() => (
    <NativeSelect
      value={speed}
      onChange={(event) => changeControls(Number(event.target.value), sound)}
      inputProps={{ "aria-label": "재생 속도" }}
      disableUnderline
      sx={{ flexShrink: 0, fontSize: 14, fontWeight: 700, whiteSpace: "nowrap",
        "& select": { pl: 1.25, height: 44, py: 0, boxSizing: "border-box", borderRadius: "10px" } }}
    >
      {[0.5, 1, 1.5, 2].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
    </NativeSelect>
  ), [speed, sound, changeControls]);

  const repeatControl = useMemo(() => (
    <Tooltip title={reducedMotion ? "" : "현재 단계 반복"}>
      <IconButton aria-label="현재 단계 반복" aria-pressed={repeat} color={repeat ? "primary" : "default"}
        disabled={reducedMotion}
        onClick={toggleRepeat}
        sx={{ width: 44, height: 44, flexShrink: 0,
          ...(repeat && { bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.24 : 0.12) }) }}>
        <RepeatOneRoundedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  ), [repeat, reducedMotion, toggleRepeat]);

  const caption = useMemo(() => (
    <Box aria-live="polite" aria-atomic="true" sx={{
      position: "absolute", top: 0, left: 0, right: 0, zIndex: 2, pointerEvents: "none",
      pl: { xs: "calc(16px + env(safe-area-inset-left))", sm: "calc(24px + env(safe-area-inset-left))" },
      pr: { xs: "calc(16px + env(safe-area-inset-right))", sm: "calc(24px + env(safe-area-inset-right))" },
      pt: { xs: "calc(8px + env(safe-area-inset-top))", sm: "calc(12px + env(safe-area-inset-top))" },
      pb: { xs: 0.75, sm: 0.5 },
      display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
      textAlign: "center", gap: 0.25,
      background: (theme) => `linear-gradient(to bottom, ${alpha(theme.palette.background.paper,
        theme.palette.mode === "dark" ? 0.55 : 0.65)} 0%, ${alpha(theme.palette.background.paper, 0)} 100%)`,
    }}>
      <Typography component="p" color="text.secondary" sx={{ maxWidth: "100%", fontSize: { xs: 12, sm: 13 }, lineHeight: 1.3 }}>
        {index + 1} / {steps.length}단계{!finished && checkpoint && ` · ${checkpoint}`}
      </Typography>
      <Typography component="p" sx={{ fontWeight: 700, fontSize: { xs: 15, sm: 17, lg: 18 }, lineHeight: 1.35,
        "@media (max-height: 520px) and (min-width: 420px)": { fontSize: 14 } }}>
        {finished ? checkpoint : steps[index].instruction}
      </Typography>
    </Box>
  ), [checkpoint, finished, index, steps]);

  const transport = useMemo(() => (
    <Box sx={{ gridArea: "transport", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
      gap: { xs: 0.75, sm: 1 }, minWidth: 0,
      "& .MuiButton-root": { minHeight: 44, px: { xs: 1, sm: 1.25 }, whiteSpace: "nowrap" },
      "& .MuiButton-startIcon, & .MuiButton-endIcon": { display: { xs: "none", sm: "inherit" } } }}>
      <Button variant="outlined" disabled={atStart} onClick={goPrevious} startIcon={<SkipPreviousRoundedIcon />}>
        이전 단계
      </Button>
      <Button variant="contained" disabled={finished && !repeat} onClick={togglePlay}
        startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}>
        {playing ? "일시정지" : "재생"}
      </Button>
      <Button variant="outlined" disabled={finished} onClick={goNext} endIcon={<SkipNextRoundedIcon />}>
        다음 단계
      </Button>
    </Box>
  ), [atStart, finished, playing, repeat, goPrevious, goNext, togglePlay]);

  return (
    <Box sx={{
        position: "relative", display: "flex", flexDirection: "column", width: "100%", height: "100%", minHeight: 0,
        overflow: "hidden", wordBreak: "keep-all", overscrollBehavior: "contain",
        pb: { xs: "calc(8px + env(safe-area-inset-bottom))", sm: "calc(12px + env(safe-area-inset-bottom))" },
      }}>
        <Box sx={{
          position: "relative", flex: 1, minHeight: 0, display: "flex", alignItems: "center", overflow: "hidden",
          "--caption-space": "calc(88px + env(safe-area-inset-top))",
          "@media (min-width: 600px)": { "--caption-space": "calc(56px + env(safe-area-inset-top))" },
        }}>
          {caption}
          <PaperView lesson={lesson} position={position} playing={playing || (fraction === 1 && !finished)}
            camera={camera} hintId={hintId} />
        </Box>
        <Box sx={{
          "--dock-gap": { xs: "8px", sm: "12px", lg: "16px" },
          flexShrink: 0, maxWidth: 1120, mx: "auto",
          width: "calc(100% - 2 * (var(--dock-gap) + max(env(safe-area-inset-left), env(safe-area-inset-right))))",
          display: "grid", alignItems: "center",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) auto" },
          gridTemplateAreas: { xs: '"header" "camera" "controls"', sm: '"header camera" "controls controls"' },
          columnGap: { sm: 1.5, lg: 2.5 }, rowGap: { xs: 0.5, sm: 0.75, lg: 1 },
          px: { xs: 1, sm: 1.5, lg: 2 }, py: { xs: 0.75, sm: 1 },
          borderRadius: "16px", border: 1, borderColor: "divider",
          bgcolor: (theme) => alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.72 : 0.78),
          backdropFilter: "blur(20px) saturate(140%)", WebkitBackdropFilter: "blur(20px) saturate(140%)",
          boxShadow: (theme) => `0 18px 48px ${alpha(theme.palette.mode === "dark" ? "#000000" : "#0f2936",
            theme.palette.mode === "dark" ? 0.45 : 0.16)}`,
        }}>
          {dockHeader}
          <CameraControls hintId={hintId} preset={preset} selectPreset={selectPreset} zoom={zoom} zoomBy={zoomBy}
            reset={resetCamera} />
          <Box sx={{
            gridArea: "controls", display: "grid", alignItems: "center", minWidth: 0,
            gridTemplateColumns: { xs: "minmax(0, 1fr) auto", sm: "auto minmax(0, 1fr) auto" },
            gridTemplateAreas: { xs: '"progress speed" "transport transport"', sm: '"transport progress speed"' },
            columnGap: { xs: 1, sm: 1.5 }, rowGap: { xs: 0.5, sm: 0 },
            "@media (max-height: 520px) and (min-width: 420px)": {
              gridTemplateColumns: "auto minmax(0, 1fr) auto",
              gridTemplateAreas: '"transport progress speed"',
            },
          }}>
            <Box sx={{ gridArea: "progress", minWidth: 0, minHeight: 44, display: "flex", alignItems: "center",
              px: { xs: 0.5, sm: 0 } }}>
              <Slider
                aria-label="접기 진행률"
                min={0}
                max={1}
                step={0.01}
                value={fraction}
                getAriaValueText={(value) => `${Math.round(value * 100)}%`}
                onPointerDown={() => setPlayback(null)}
                onChange={(_, value) => seek(value as number)}
                slotProps={progressSlots}
                sx={{ height: 6, py: "19px" }}
              />
            </Box>
            <Box sx={{ gridArea: "speed", justifySelf: "end", display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
              {repeatControl}
              {speedControl}
            </Box>
            {transport}
          </Box>
        </Box>
      </Box>
  );
}
