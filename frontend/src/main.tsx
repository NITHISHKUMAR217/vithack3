import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, useReducedMotion } from 'framer-motion';
import { mountWarRoom } from '../public/app.js';
import '../public/styles.css';
// The same accessible controller also powers the zero-install preview.
function WarRoom() {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => { if(root.current) return mountWarRoom(root.current); }, []);
  return <motion.div initial={{opacity:reduced?1:0}} animate={{opacity:1}} transition={{duration:.25}}><div ref={root} /></motion.div>;
}
createRoot(document.getElementById('root')!).render(<WarRoom />);
