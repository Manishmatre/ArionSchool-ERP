import React from 'react';

/** Toolbar card for search + filters + actions on list pages */
const FilterBar = ({ children, className = '' }) => (
  <div className={`erp-filters card card-pad min-w-0 ${className}`}>
    <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-3 md:gap-4">{children}</div>
  </div>
);

export const FilterBarActions = ({ children, className = '' }) => (
  <div className={`erp-filter-actions max-w-full flex flex-wrap items-center gap-2 md:ml-auto ${className}`}>{children}</div>
);

export default FilterBar;
