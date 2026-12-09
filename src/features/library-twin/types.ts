export interface ZoneArea {
  id: string;
  name: string;
  kind?: 'reading' | 'newspaper' | 'reference' | 'digital' | 'stacks';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  borderColor: string;
}

export interface AisleSegment {
  id: string;
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface RackNode {
  id: string;
  label: string;
  floor: number;
  zone: string;
  subjectRange: string;
  x: number;
  y: number;
  width: number;
  height: number;
  shelves: string[];
  waypointId: string;
}

export interface LandmarkNode {
  id: string;
  label: string;
  kind: 'entrance' | 'desk' | 'kiosk' | 'lab';
  x: number;
  y: number;
  waypointId: string;
}

export interface WaypointNode {
  id: string;
  x: number;
  y: number;
  label: string;
  neighbors: string[];
}

export interface FloorLayout {
  floorName: string;
  floorNumber: number;
  isPrototype: boolean;
  width: number;
  height: number;
  metersPerUnit: number;
  zones: ZoneArea[];
  aisles: AisleSegment[];
  racks: RackNode[];
  landmarks: LandmarkNode[];
  waypoints: WaypointNode[];
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  waypointId: string;
}

export interface RouteResult {
  startLabel: string;
  targetRack: RackNode;
  points: Array<{ x: number; y: number }>;
  steps: RouteStep[];
  totalDistanceMeters: number;
  estimatedSeconds: number;
}
