/**
 * scenes-widget-row-opens.tsx: a row in a large widget that opens with more numbers and a button.
 * Shows the four moments (closed, open, running, done), plus the real five-pair CDN case with addresses and a failed run.
 */
import {
  NockerlPeakChart,
  NockerlWidget,
  NockerlWidgetGrid,
  NockerlWidgetRows,
  type NockerlWidgetRow,
  type NockerlWidgetRowActionState,
} from '../packages/react/src/index';
import type { Scene } from './scene';

const DAYS = [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52].map((value, i) => ({
  id: `d${i}`,
  label: i === 0 ? 'Dec 20' : i === 13 ? 'Now' : `Dec ${20 + i}`,
  value,
}));

function cdnRows(shopState?: NockerlWidgetRowActionState, shopResult?: string, fivePairs = false, mixed = false): NockerlWidgetRow[] {
  const shopDetails = fivePairs
    ? [
        { value: '12,300', label: 'requests' },
        { value: '640 MB', label: 'traffic' },
        { value: '71 %', label: 'from the cache' },
        { value: '$0.18', label: 'this month' },
        { value: 'shop.example\nwww.shop.example\ncdn.shop.example', label: 'addresses' },
      ]
    : [
        { value: '12,300', label: 'requests' },
        { value: '640 MB', label: 'traffic' },
        { value: '71 %', label: 'from the cache' },
      ];
  return [
    {
      id: 'garden',
      name: 'garden.example',
      says: '41,000 requests',
      end: '1.2 GB',
      details: [
        { value: '41,000', label: 'requests' },
        { value: '1.2 GB', label: 'traffic' },
        { value: '88 %', label: 'from the cache' },
      ],
      action: { label: 'Empty the cache' },
    },
    {
      id: 'shop',
      name: 'shop.example',
      says: '12,300 requests',
      end: '640 MB',
      details: shopDetails,
      action: { label: 'Empty the cache', state: shopState, result: shopResult },
    },
    {
      id: 'photos',
      name: 'photos.example',
      says: '8,100 requests',
      end: '18 GB',
      details: mixed
        ? undefined
        : [
            { value: '8,100', label: 'requests' },
            { value: '18 GB', label: 'traffic' },
            { value: 'Off', label: 'cache' },
          ],
    },
    {
      id: 'pond',
      name: 'pond.example',
      says: '940 requests',
      end: '31 MB',
      details: [
        { value: '940', label: 'requests' },
        { value: '31 MB', label: 'traffic' },
        { value: '93 %', label: 'from the cache' },
      ],
      action: { label: 'Empty the cache' },
    },
  ];
}

interface MomentProps {
  id: string;
  title: string;
  defaultOpen?: string | null;
  state?: NockerlWidgetRowActionState;
  result?: string;
  fivePairs?: boolean;
  mixed?: boolean;
}

const Moment = ({ id, title, defaultOpen = null, state, result, fivePairs = false, mixed = false }: MomentProps) => (
  <div style={{ width: 419 }}>
    <NockerlWidgetGrid widgets={[{ id, name: title, shape: 'large', grows: 'large' }]} large={[id]} ariaLabel={title}>
      {() => (
        <NockerlWidget title={title} value="98 %" says="from the cache">
          <NockerlPeakChart height="fill" peaks={DAYS} ariaLabel="Requests of the last two weeks" />
          <NockerlWidgetRows rows={cdnRows(state, result, fivePairs, mixed)} defaultOpen={defaultOpen} ariaLabel="Websites" />
        </NockerlWidget>
      )}
    </NockerlWidgetGrid>
  </div>
);

const widgetRowOpens: Scene = {
  name: 'widget-row-opens',
  widths: [900],
  show: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 419px)', gap: 16 }}>
      <Moment id="closed" title="CDN" />
      <Moment id="open" title="CDN" defaultOpen="shop" />
      <Moment id="running" title="CDN" defaultOpen="shop" state="runs" />
      <Moment id="done" title="CDN" defaultOpen="shop" state="done" result="Emptied just now" />
      <Moment id="cdn-full" title="CDN" defaultOpen="shop" fivePairs />
      <Moment id="failed" title="CDN" defaultOpen="shop" state="failed" result="Could not reach the CDN" mixed />
    </div>
  ),
};

export const WIDGET_ROW_OPENS: readonly Scene[] = [widgetRowOpens];
