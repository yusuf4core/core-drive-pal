import { useEffect } from 'react';
import { useDemo, useTodayTotals } from '@/lib/fc/store';
import { reconcileStreak } from '@4core/core/game';
import { buildCores, summarizeCores } from '@4core/core/cores';
import { getWeekSchedule, programmeById, computeReadiness } from '@4core/core/programmes';
import { todayKey } from '@4core/core/data';
export function useClosedCores(){
 const s=useDemo(),fuel=useTodayTotals();const schedule=getWeekSchedule(programmeById(s.programmeId,s.generatedProgramme),s.workoutLog,s.programmeWeek);
 return summarizeCores(buildCores({kcal:fuel.total.kcal,kcalTarget:fuel.targets.kcal,protein:fuel.total.protein,proteinTarget:fuel.targets.protein,waterMl:fuel.waterMl,waterTargetMl:fuel.targets.waterMl,canCount:0,trainingDay:!!schedule.todaySession,workoutLoggedToday:s.workoutLog.some(w=>w.date===todayKey()),restDayLogged:s.restDaysLogged.includes(todayKey()),sessionTime:null,sleepHours:s.readiness.sleepHours,readinessScore:computeReadiness(s.readiness).score,forceClosed:s.demoCoresClosedDate===todayKey()})).closedCount;
}
export function StreakProtection(){
 const game=useDemo(s=>s.game),active=useDemo(s=>s.activeCelebration);
 useEffect(()=>{const check=()=>{const s=useDemo.getState(),next=reconcileStreak(s.game);if(next!==s.game)s.set({game:next,xp:next.xp,streakDays:next.streakDays});};check();const timer=window.setInterval(check,60000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>{if(active)return;const next=game.queuedCelebrations.find(c=>c.kind==='streak_milestone');if(next)useDemo.getState().set({activeCelebration:next,game:{...game,queuedCelebrations:game.queuedCelebrations.filter(c=>c.id!==next.id)}});},[game,active]);return null;
}
