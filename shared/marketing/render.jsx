import React from 'react';
import { renderToString } from 'react-dom/server';
import Site from './Site';

export function render(props) {
  return renderToString(<Site {...props} />);
}
