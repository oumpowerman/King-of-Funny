import React from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Film } from 'lucide-react';

interface BuilderStep2PoolCollapsedStripProps {
  pickerCandidatesCount: number;
  onExpand: () => void;
  transition: {
    type: 'spring';
    stiffness: number;
    damping: number;
    mass: number;
  };
}

export const BuilderStep2PoolCollapsedStrip: React.FC<
  BuilderStep2PoolCollapsedStripProps
> = ({ pickerCandidatesCount, onExpand, transition }) => {
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 60 }}
      transition={transition}
      onClick={onExpand}
      className="w-full h-full min-h-[420px] ios-glass-card border-2 border-indigo-100/90 hover:border-indigo-300 rounded-2xl p-2.5 flex flex-col items-center justify-between gap-4 cursor-pointer group"
      title="เปิดคลังฟุตเทจ"
    >
      <div className="flex flex-col items-center gap-2">
        <div className="w-10 h-10 rounded-2xl bg-indigo-50/90 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors shadow-2xs">
          <Film className="w-5 h-5" />
        </div>
        <span className="px-2 py-0.5 rounded-lg ios-primary-btn text-white font-mono text-xs font-extrabold tabular-nums">
          {pickerCandidatesCount}
        </span>
      </div>

      <div className="flex items-center gap-1.5 my-auto">
        <span className="[writing-mode:vertical-rl] text-xs font-extrabold text-slate-700 tracking-wider group-hover:text-indigo-700 py-2 whitespace-nowrap">
          คลังฟุตเทจ ({pickerCandidatesCount})
        </span>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <motion.div
          animate={{ x: [0, -5, 0] }}
          transition={{
            repeat: Infinity,
            duration: 1.4,
            ease: 'easeInOut',
          }}
          className="w-8 h-8 rounded-xl bg-white/90 group-hover:bg-indigo-600 text-indigo-600 group-hover:text-white border border-indigo-200/90 flex items-center justify-center shadow-2xs"
        >
          <ChevronLeft className="w-4 h-4" />
        </motion.div>
        <span className="text-[11px] font-extrabold text-indigo-600 group-hover:text-indigo-800 whitespace-nowrap">
          เปิดคลัง
        </span>
      </div>
    </motion.button>
  );
};
