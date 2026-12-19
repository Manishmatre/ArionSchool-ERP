import React, { useLayoutEffect, useRef, useState } from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

// A shared strip for route links and in-page controls. Keep touch scrolling
// and expose buttons when there are more tabs than fit in the available space.
export default function TabStrip({ children, activeKey, label, className }) {
  const frame = useRef(null);
  const row = useRef(null);
  const [overflow, setOverflow] = useState(false);
  const [edges, setEdges] = useState({ start: true, end: false });

  function updateEdges() {
    const el = row.current;
    const start = el.scrollLeft <= 1;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    setEdges(old => old.start === start && old.end === end ? old : { start, end });
  }

  const tabCount = React.Children.count(children);
  useLayoutEffect(() => {
    const el = row.current;
    function measure() {
      setOverflow(el.scrollWidth > frame.current.clientWidth + 1);
      const active = el.querySelector('[aria-current="page"], [aria-pressed="true"]');
      if (active && el.scrollWidth > el.clientWidth) {
        const offset = active.getBoundingClientRect().left - el.getBoundingClientRect().left;
        el.scrollLeft += offset - (el.clientWidth - active.offsetWidth) / 2;
      }
      updateEdges();
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const tab of el.children) observer.observe(tab);
    return () => observer.disconnect();
  }, [activeKey, tabCount]);

  function arrow(direction, disabled, Icon) {
    return overflow && (
      <button type="button" aria-label={'Scroll ' + label + (direction < 0 ? ' left' : ' right')}
        disabled={disabled} className="shrink-0 grid place-items-center w-9 min-h-[40px] text-primary-600 disabled:text-slate-400 disabled:opacity-40"
        onClick={() => row.current.scrollBy({ left: direction * row.current.clientWidth * 0.75 })}>
        <Icon size={18} />
      </button>
    );
  }

  return (
    <div ref={frame} className={'flex items-center min-w-0 w-full ' + className}>
      {arrow(-1, edges.start, FiChevronLeft)}
      <div ref={row} className="erp-tabs flex items-center min-w-0 flex-1 overflow-x-auto no-scrollbar gap-0.5 -mb-px" onScroll={updateEdges}>
        {children}
      </div>
      {arrow(1, edges.end, FiChevronRight)}
    </div>
  );
}
