import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { computeRouteToRack, floorLayout } from '../service';
import { LibraryMap } from '../components/LibraryMap';

describe('Library Twin service & map', () => {
  it('computes shortest walkable route from Main Entrance to RACK-B1', () => {
    const route = computeRouteToRack('RACK-B1', 'WP-ENTRANCE', 'S2');
    expect(route).not.toBeNull();
    expect(route?.targetRack.id).toBe('RACK-B1');
    expect(route?.points.length).toBeGreaterThan(3);
    expect(route?.totalDistanceMeters).toBeGreaterThan(0);
    expect(route?.steps.some((s) => s.instruction.includes('Shelf S2'))).toBe(true);
  });

  it('returns null for an unknown rackId', () => {
    expect(computeRouteToRack('RACK-UNKNOWN')).toBeNull();
  });

  it('routes to RACK-5A for NPTEL C Language books', () => {
    const route = computeRouteToRack('RACK-5A', 'WP-ENTRANCE', 'S1');
    expect(route).not.toBeNull();
    expect(route?.targetRack.label).toBe('Rack 5A');
  });

  it('renders floor racks and emits selection on rack click', () => {
    const stats = new Map<string, { totalCopies: number; availableCopies: number; bookCount: number }>();
    floorLayout.racks.forEach((r) => stats.set(r.id, { totalCopies: 3, availableCopies: 2, bookCount: 2 }));
    const route = computeRouteToRack('RACK-A1');

    let clickedRack = '';
    render(
      <LibraryMap
        layout={floorLayout}
        selectedRackId="RACK-A1"
        onSelectRack={(id) => {
          clickedRack = id;
        }}
        rackStats={stats}
        route={route}
      />
    );

    const rackB1 = screen.getByTestId('rack-RACK-B1');
    fireEvent.click(rackB1);
    expect(clickedRack).toBe('RACK-B1');
    expect(screen.getByTestId('twin-route-overlay')).toBeInTheDocument();
  });
});
