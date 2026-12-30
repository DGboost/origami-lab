import React, { useId } from "react";
import { Box, Button, CardActionArea, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";
import { SegmentedControl } from "./SegmentedControl";
import { lessons, type Lesson } from "./lessons";
import { LessonPreview } from "./PaperView";

type PaperFilter = Lesson["paper"] | null;

export function lessonPdfDownload({ id, title }: Pick<Lesson, "id" | "title">) {
  return {
    href: `${import.meta.env.BASE_URL}origami/${id}.pdf`,
    download: `종이접기-${title}-설명서.pdf`,
    label: `${title} PDF 설명서 다운로드`,
  };
}

export default function LessonList({ paper, onPaperChange, onSelect }: {
  paper: PaperFilter;
  onPaperChange: (paper: PaperFilter) => void;
  onSelect: (lesson: Lesson) => void;
}) {
  const id = useId();
  const visibleLessons = paper ? lessons.filter(lesson => lesson.paper === paper) : lessons;

  return (
    <Box sx={{ width: "100%", maxWidth: 1040, mx: "auto", py: { xs: 1, sm: 2 }, wordBreak: "keep-all", overflowWrap: "anywhere" }}>
      <Box sx={{ mb: 2, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Typography component="h2" sx={{ fontSize: { xs: 22, sm: 28 }, fontWeight: 700 }}>
          어떤 모양을 접어 볼까요?
        </Typography>
        <SegmentedControl<PaperFilter>
          aria-label="권장 색종이 종류"
          options={[
            { value: null, label: "전체" },
            { value: "단면", label: "단면 색종이" },
            { value: "양면", label: "양면 색종이" },
          ]}
          value={paper}
          onChange={onPaperChange}
          optionSx={{ height: 44, fontSize: 14 }}
        />
      </Box>
      <Box component="ul" role="list" sx={{ m: 0, p: 0, listStyle: "none", display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 250px), 1fr))", gap: { xs: 1.5, sm: 2 } }}>
        {visibleLessons.map((lesson) => {
          const label = lesson.id === "kite" ? `튜토리얼 · ${lesson.title}` : lesson.title;
          const detailsId = `${id}-${lesson.id}`;
          const pdf = lessonPdfDownload(lesson);

          return (
            <Box component="li" key={lesson.id} sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 0.75 }}>
              <CardActionArea aria-label={label} aria-describedby={detailsId} onClick={() => onSelect(lesson)} disableRipple
                sx={{ flex: "1 1 auto", p: 1, textAlign: "left", border: 1, borderColor: "divider", borderRadius: "12px",
                  bgcolor: "background.paper", display: "flex", flexDirection: "column", alignItems: "stretch",
                  justifyContent: "flex-start", "&:hover": { borderColor: "primary.main" },
                  "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 } }}>
                <Box component="span" aria-hidden="true" sx={{ display: "block", height: { xs: 116, sm: 152 },
                  borderRadius: "10px", bgcolor: (theme) => alpha(
                    theme.palette[lesson.id === "kite" ? "primary" : lesson.id === "heart" ? "error"
                      : lesson.id === "giraffe" ? "warning" : lesson.id === "bat" ? "secondary" : "info"].main,
                    theme.palette.mode === "dark" ? 0.2 : 0.09,
                  ) }}>
                  <LessonPreview lesson={lesson} />
                </Box>
                <Box component="span" sx={{ display: "block", px: 1, pt: 1, pb: 0.5 }}>
                  <Typography component="span" sx={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                    gap: 1, fontSize: 17, fontWeight: 700 }}>
                    {label}
                    <ArrowForwardRoundedIcon aria-hidden="true" sx={{ fontSize: 18, color: "text.secondary", flexShrink: 0 }} />
                  </Typography>
                  <Box component="span" id={detailsId} sx={{ display: "block" }}>
                    <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block", mb: 0.75 }}>
                      난이도 {lesson.level} · {lesson.steps.length}단계 · {lesson.paper} 색종이
                    </Typography>
                    <Typography component="span" variant="body2" sx={{ display: "block" }}>
                      {lesson.materials}
                    </Typography>
                    <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block" }}>
                      {lesson.paper === "양면" && "앞뒤가 같은 색 권장 · "}가위·풀 필요 없음
                    </Typography>
                  </Box>
                </Box>
              </CardActionArea>
              <Button component="a" href={pdf.href} download={pdf.download} aria-label={pdf.label}
                variant="outlined" color="inherit" startIcon={<PictureAsPdfRoundedIcon />}
                sx={{ minHeight: 44, width: "100%", borderRadius: "10px", borderColor: "divider",
                  fontSize: 14, fontWeight: 700, whiteSpace: "nowrap" }}>
                PDF 설명서 다운로드
              </Button>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
