import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Sheet } from "./ui";
import { useDemo } from "@/lib/fc/store";
import { previousMonth } from "@4core/core/wrapped";
export function MonthlyWrappedPrompt(){const s=useDemo(),[open,setOpen]=useState(false);useEffect(()=>{if(new Date().getDate()===1&&!(s.wrappedSeenMonths??[]).includes(previousMonth())&&!s.activeWorkout&&!s.activeCelebration)setOpen(true);},[]);return <Sheet open={open} onClose={()=>setOpen(false)} title="Your month, wrapped"><p>Your sessions, streaks and 4 Cores. A month of showing up.</p><Button asChild className="fc-btn"><Link to="/wrapped" onClick={()=>setOpen(false)}>Open 4Core Wrapped</Link></Button><Button variant="ghost" onClick={()=>{s.set({wrappedSeenMonths:[...(s.wrappedSeenMonths??[]),previousMonth()]});setOpen(false);}}>Not now</Button></Sheet>;}