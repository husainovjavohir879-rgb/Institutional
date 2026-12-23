"use client";

import { useEffect, useRef, useState } from "react";
import { Flame, Play, RotateCcw, Zap } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button, Toggle } from "@/components/ui/Controls";
import { useTranslation } from "@/i18n";
import { useAppState } from "@/context/AppStateContext";

export function SimulationToolbar() {
  const { t } = useTranslation();
  const { runTick, copies, resetDemo } = useAppState();
  const [auto, setAuto] = useState(false);
  const [ticks, setTicks] = useState(0);
  const tickRef = useRef(runTick);
  useEffect(() => {
    tickRef.current = runTick;
  }, [runTick]);
  const activeCount = copies.filter((c) => c.status === "active").length;

  useEffect(() => {
    if (!auto) return;
    if (activeCount === 0) {
      setAuto(false);
      return;
    }
    const id = setInterval(() => {
      tickRef.current();
      setTicks((n) => n + 1);
    }, 1800);
    return () => clearInterval(id);
  }, [auto, activeCount]);

  const fire = (shock?: number) => {
    runTick(shock ? { shockPct: shock } : undefined);
    setTicks((n) => n + 1);
  };

  return (
    <GlassCard glow="sky" className="flex flex-wrap items-center gap-3">
      <div className="mr-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Zap size={15} className="text-sky-400" /> {t("sim.title")}
        </div>
        <div className="text-[11px] text-slate-500">{t("sim.hint", { n: ticks })}</div>
      </div>
      <Button variant="primary" size="sm" icon={<Play size={14} />} disabled={activeCount === 0} onClick={() => fire()}>
        {t("sim.tick")}
      </Button>
      <Toggle checked={auto} onChange={setAuto} label={t("sim.auto")} disabled={activeCount === 0} />
      <div className="mx-1 hidden h-6 w-px bg-white/10 md:block" />
      <Button variant="secondary" size="sm" icon={<Flame size={14} className="text-amber-400" />} disabled={activeCount === 0} onClick={() => fire(4)}>
        {t("sim.shock", { pct: 4 })}
      </Button>
      <Button variant="danger" size="sm" icon={<Flame size={14} />} disabled={activeCount === 0} onClick={() => fire(10)}>
        {t("sim.crash", { pct: 10 })}
      </Button>
      <Button variant="ghost" size="sm" className="ml-auto" icon={<RotateCcw size={13} />} onClick={() => { setAuto(false); setTicks(0); resetDemo(); }}>
        {t("sim.reset")}
      </Button>
    </GlassCard>
  );
}
