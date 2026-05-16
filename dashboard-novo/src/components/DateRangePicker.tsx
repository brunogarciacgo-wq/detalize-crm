"use client";

import { useState, useRef, useEffect } from "react";
import { DayPicker } from "react-day-picker";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useColors } from "../hooks/useColors";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
  value: { start: string; end: string };
  onChange: (range: { start: string; end: string }) => void;
}

function toDate(s: string): Date | undefined {
  if (!s) return undefined;
  const d = new Date(s + "T00:00:00");
  return isNaN(d.getTime()) ? undefined : d;
}
function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const MONTHS_PT = [
  "Janeiro","Fevereiro","Março","Abril","Maio","Junho",
  "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro",
];

export function DateRangePicker({ value, onChange }: Props) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<DateRange | undefined>(() => ({
    from: toDate(value.start),
    to:   toDate(value.end),
  }));
  const [month, setMonth] = useState(() => {
    const d = toDate(value.start);
    return d ? new Date(d.getFullYear(), d.getMonth(), 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  });

  const containerRef = useRef<HTMLDivElement>(null);

  // Sync external value → internal range
  useEffect(() => {
    setRange({ from: toDate(value.start), to: toDate(value.end) });
  }, [value.start, value.end]);

  // Click outside → close
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const formattedLabel = (() => {
    if (range?.from && range?.to)
      return `${format(range.from, "dd/MM/yyyy")} – ${format(range.to, "dd/MM/yyyy")}`;
    if (range?.from)
      return format(range.from, "dd/MM/yyyy");
    return "Selecionar período";
  })();

  const handleApply = () => {
    if (range?.from && range?.to) {
      onChange({ start: toIso(range.from), end: toIso(range.to) });
    }
    setOpen(false);
  };

  const handleClear = () => {
    setRange(undefined);
    onChange({ start: "", end: "" });
  };

  const years = Array.from({ length: 30 }, (_, i) => new Date().getFullYear() - 10 + i - 9);

  // — CSS injected for react-day-picker internals —
  const accent = c.isDark ? "#fff000" : "#b89a00";
  const accentText = "#040404";
  const bg = c.isDark ? "rgba(10,10,10,0.98)" : "#ffffff";
  const border = c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.09)";
  const cellHover = c.isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
  const rangeMiddleBg = c.isDark ? "rgba(255,240,0,0.1)" : "rgba(200,170,0,0.1)";
  const rangeMiddleHover = c.isDark ? "rgba(255,240,0,0.15)" : "rgba(200,170,0,0.18)";
  const todayColor = c.isDark ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.55)";
  const outsideColor = c.isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.2)";
  const textPrimary = c.textPrimary;
  const textMuted = c.textMuted;

  const calendarCss = `
    .rsp-calendar .rdp { margin: 0; font-family: 'Inter', sans-serif; }
    .rsp-calendar .rdp-months { display: flex; }
    .rsp-calendar .rdp-month { width: 100%; }
    .rsp-calendar .rdp-caption { display: flex; align-items: center; justify-content: center; position: relative; height: 36px; margin-bottom: 4px; }
    .rsp-calendar .rdp-caption_label { font-size: 13px; font-weight: 700; color: ${textPrimary}; font-family: 'Space Grotesk', sans-serif; }
    .rsp-calendar .rdp-nav { display: flex; justify-content: space-between; width: 100%; position: absolute; top: 0; left: 0; right: 0; }
    .rsp-calendar .rdp-nav_button { background: none; border: none; cursor: pointer; width: 36px; height: 36px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: ${textMuted}; transition: background 0.15s, color 0.15s; padding: 0; }
    .rsp-calendar .rdp-nav_button:hover { background: ${cellHover}; color: ${textPrimary}; }
    .rsp-calendar .rdp-nav_button:disabled { opacity: 0.3; cursor: default; }
    .rsp-calendar .rdp-table { width: 100%; border-collapse: collapse; }
    .rsp-calendar .rdp-head_row { display: grid; grid-template-columns: repeat(7, 1fr); }
    .rsp-calendar .rdp-head_cell { font-size: 11px; font-weight: 600; text-align: center; color: ${textMuted}; padding: 4px 0 6px; text-transform: uppercase; letter-spacing: 0.04em; }
    .rsp-calendar .rdp-tbody { display: flex; flex-direction: column; gap: 2px; }
    .rsp-calendar .rdp-row { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
    .rsp-calendar .rdp-cell { text-align: center; padding: 0; }
    .rsp-calendar .rdp-button { width: 36px; height: 36px; border: none; background: none; cursor: pointer; border-radius: 8px; font-size: 13px; font-weight: 500; color: ${textPrimary}; transition: background 0.12s, color 0.12s; padding: 0; display: flex; align-items: center; justify-content: center; }
    .rsp-calendar .rdp-button:hover:not(.rdp-day_selected):not(.rdp-day_range_start):not(.rdp-day_range_end) { background: ${cellHover}; }
    .rsp-calendar .rdp-day_today .rdp-button { font-weight: 800; position: relative; }
    .rsp-calendar .rdp-day_today .rdp-button::after { content: ''; position: absolute; bottom: 4px; left: 50%; transform: translateX(-50%); width: 4px; height: 4px; border-radius: 50%; background: ${accent}; }
    .rsp-calendar .rdp-day_selected .rdp-button, .rsp-calendar .rdp-day_range_start .rdp-button, .rsp-calendar .rdp-day_range_end .rdp-button { background: ${accent}; color: ${accentText}; font-weight: 700; border-radius: 8px; }
    .rsp-calendar .rdp-day_range_start .rdp-button { border-radius: 8px 0 0 8px; }
    .rsp-calendar .rdp-day_range_end .rdp-button { border-radius: 0 8px 8px 0; }
    .rsp-calendar .rdp-day_range_start.rdp-day_range_end .rdp-button { border-radius: 8px; }
    .rsp-calendar .rdp-day_range_middle { background: ${rangeMiddleBg}; border-radius: 0; }
    .rsp-calendar .rdp-day_range_middle .rdp-button { background: transparent; color: ${textPrimary}; border-radius: 0; }
    .rsp-calendar .rdp-day_range_middle:hover { background: ${rangeMiddleHover}; }
    .rsp-calendar .rdp-day_outside .rdp-button { color: ${outsideColor}; }
    .rsp-calendar .rdp-day_disabled .rdp-button { opacity: 0.3; cursor: default; }
    .rsp-calendar .rdp-day_hidden { visibility: hidden; }
  `;

  const triggerActive = value.start && value.end;

  return (
    <div ref={containerRef} style={{ position: "relative", display: "inline-block" }}>
      <style>{calendarCss}</style>

      {/* Trigger button — matches the filter bar pill style */}
      <motion.button
        onClick={() => setOpen(o => !o)}
        whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
        style={{
          background: triggerActive ? c.accentDim : (c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"),
          border: `1px solid ${triggerActive ? c.accentBorder : c.cardBorder}`,
          color: triggerActive ? c.accent : c.textSecondary,
          fontFamily: "'Inter', sans-serif",
          outline: "none",
        }}
      >
        <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
        <span>{formattedLabel}</span>
      </motion.button>

      {/* Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: "absolute",
              top: "calc(100% + 8px)",
              left: 0,
              zIndex: 50,
              background: bg,
              border: `1px solid ${border}`,
              borderRadius: 16,
              boxShadow: c.isDark
                ? "0 0 0 1px rgba(255,255,255,0.06), 0 20px 60px rgba(0,0,0,0.8)"
                : "0 4px 6px rgba(0,0,0,0.05), 0 20px 50px rgba(0,0,0,0.15)",
              padding: "16px",
              minWidth: 292,
              backdropFilter: "blur(24px)",
            }}
          >
            {/* Year / Month selectors */}
            <div className="flex gap-2 mb-4">
              <select
                value={month.getFullYear()}
                onChange={e => setMonth(new Date(Number(e.target.value), month.getMonth(), 1))}
                style={{
                  flex: 1,
                  background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                  border: `1px solid ${border}`,
                  borderRadius: 8,
                  color: c.textPrimary,
                  fontSize: 12,
                  fontWeight: 600,
                  fontFamily: "'Space Grotesk', sans-serif",
                  padding: "6px 8px",
                  cursor: "pointer",
                  outline: "none",
                  colorScheme: c.isDark ? "dark" : "light",
                }}
              >
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
              <select
                value={month.getMonth()}
                onChange={e => setMonth(new Date(month.getFullYear(), Number(e.target.value), 1))}
                style={{
                  flex: 2,
                  background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                  border: `1px solid ${border}`,
                  borderRadius: 8,
                  color: c.textPrimary,
                  fontSize: 12,
                  fontWeight: 600,
                  fontFamily: "'Space Grotesk', sans-serif",
                  padding: "6px 8px",
                  cursor: "pointer",
                  outline: "none",
                  colorScheme: c.isDark ? "dark" : "light",
                }}
              >
                {MONTHS_PT.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
            </div>

            {/* Divider */}
            <div style={{ height: 1, background: border, marginBottom: 12 }} />

            {/* Calendar */}
            <div className="rsp-calendar">
              <DayPicker
                mode="range"
                selected={range}
                onSelect={setRange}
                month={month}
                onMonthChange={setMonth}
                locale={ptBR}
                showOutsideDays
                components={{
                  IconLeft: () => <ChevronLeft className="w-4 h-4" />,
                  IconRight: () => <ChevronRight className="w-4 h-4" />,
                }}
              />
            </div>

            {/* Divider */}
            <div style={{ height: 1, background: border, margin: "12px 0 8px" }} />

            {/* Footer */}
            <div className="flex items-center justify-between">
              <motion.button
                onClick={handleClear}
                disabled={!range?.from && !range?.to}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                style={{
                  background: "none",
                  border: `1px solid ${border}`,
                  borderRadius: 8,
                  color: c.textSecondary,
                  fontSize: 12,
                  fontWeight: 600,
                  fontFamily: "'Inter', sans-serif",
                  padding: "6px 14px",
                  cursor: "pointer",
                  opacity: (!range?.from && !range?.to) ? 0.4 : 1,
                }}
              >
                Limpar
              </motion.button>
              <motion.button
                onClick={handleApply}
                disabled={!range?.from || !range?.to}
                whileHover={{ scale: 1.02, boxShadow: "0 4px 16px rgba(255,240,0,0.3)" }}
                whileTap={{ scale: 0.97 }}
                style={{
                  background: (!range?.from || !range?.to) ? (c.isDark ? "rgba(255,240,0,0.3)" : "rgba(200,170,0,0.3)") : accent,
                  border: "none",
                  borderRadius: 8,
                  color: accentText,
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: "'Inter', sans-serif",
                  padding: "6px 20px",
                  cursor: (!range?.from || !range?.to) ? "default" : "pointer",
                }}
              >
                Aplicar
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
