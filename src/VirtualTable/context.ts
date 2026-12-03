import { createContext } from '@rc-component/context';
import type { GetComponent, TableSticky } from '../interface';

export interface StaticContextProps {
  scrollY: number;
  listItemHeight: number;
  sticky: boolean | TableSticky;
  getComponent: GetComponent;
  onScroll?: React.UIEventHandler<HTMLDivElement>;
}

export const StaticContext = createContext<StaticContextProps>(null);

export interface GridContextProps {
  columnsOffset: number[];
  /** First visible scrollable column index (includes buffer) */
  colStart: number;
  /** Last visible scrollable column index (includes buffer) */
  colEnd: number;
}

export const GridContext = createContext<GridContextProps>(null);
