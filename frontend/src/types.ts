export interface ApiEnvelope<T> {
  success: boolean
  data: T
  message?: string
  errors?: Record<string, string>
}

export interface User {
  id: number
  fullName: string
  email: string
  createdAt: string
}

export interface Home {
  id: number
  userId: number
  name: string
  address: string | null
  electricityTariff: number
  currencyCode: string
  createdAt: string
  roomCount: number
  deviceCount: number
  activeScenario: string | null
}

export type RoomType =
  | 'LIVING_ROOM' | 'BEDROOM' | 'KITCHEN' | 'BATHROOM' | 'OFFICE'
  | 'OUTDOOR' | 'HALLWAY' | 'OTHER'

export interface RoomState {
  roomId: number
  temperature: number
  humidity: number
  lux: number
  motion: boolean
  occupied: boolean
  doorOpen: boolean
  motionSince: string | null
  updatedAt: string
}

export interface Room {
  id: number
  homeId: number
  name: string
  roomType: string
  width: number
  depth: number
  positionX: number
  positionZ: number
  initialTemperature: number
  initialHumidity: number
  createdAt: string
  deviceCount: number
  state: RoomState
}

export interface DeviceType {
  id: number
  name: string
  category: string
  defaultPowerWatts: number
  description: string | null
  deviceKey: string | null
}

export type DeviceProperties = Record<string, string | number | boolean | null>

export interface Device {
  id: number
  roomId: number
  homeId: number
  name: string
  powerWatts: number
  isOn: boolean
  properties: DeviceProperties
  positionX: number
  positionY: number
  positionZ: number
  createdAt: string
  deviceKey: string | null
  category: string
  deviceTypeName: string
  lastActivity: string | null
  energyTodayKwh: number
}

export type ConditionTargetType = 'DEVICE' | 'ENVIRONMENT' | 'TIME'
export type Operator = '=' | '!=' | '>' | '<' | '>=' | '<='

export interface AutomationCondition {
  id?: number
  targetType: ConditionTargetType
  targetId: number | null
  fieldName: string
  operator: Operator
  comparisonValue: string
}

export type ActionType = 'TURN_ON' | 'TURN_OFF' | 'SET_VALUE'

export interface AutomationAction {
  id?: number
  targetDeviceId: number
  actionType: ActionType
  actionValue: DeviceProperties
}

export interface AutomationRule {
  id: number
  homeId: number
  name: string
  description: string | null
  logicalOperator: 'AND' | 'OR'
  isActive: boolean
  createdAt: string
  conditions: AutomationCondition[]
  actions: AutomationAction[]
  lastRunAt: string | null
  lastResult: string | null
  fireCount: number
}

export interface RuleExecution {
  id: number
  ruleId: number
  homeId: number
  fired: boolean
  reason: string
  conditions: unknown[]
  actions: unknown[]
  createdAt: string
}

export interface SimulationState {
  homeId: number
  running: boolean
  speedMultiplier: number
  simulatedSeconds: number
  simClockMinutes: number
  lastTick: string | null
  activeScenario: string | null
  rooms: RoomState[]
}

export interface SimulationEvent {
  id: number
  sessionId: number
  deviceId: number | null
  ruleId: number | null
  eventType: string
  description: string
  eventData: DeviceProperties
  simulatedSeconds: number
  createdAt: string
}

export interface SimulationTickResult {
  state: SimulationState
  firedRules: { ruleId: number; name: string; reason: string }[]
  events: SimulationEvent[]
  energyAddedKwh: number
}

export interface ScenarioDefinition {
  key: string
  name: string
  description: string
  icon: string
  accent: string
  actions: string[]
}

export interface EnergySummary {
  currentWatts: number
  todayKwh: number
  weekKwh: number
  monthKwh: number
  estimatedCost: number
  currencyCode: string
  tariff: number
  byRoom: { id: number; name: string; kwh: number; cost: number }[]
  byDevice: { id: number; name: string; kwh: number; cost: number }[]
  series: { label: string; kwh: number; cost: number }[]
  recommendations: { title: string; description: string; impact: string }[]
}

export type ActivityType =
  | 'DEVICE' | 'AUTOMATION' | 'ENERGY' | 'SECURITY'
  | 'ENVIRONMENT' | 'SCENARIO' | 'SYSTEM'

export type ActivitySeverity = 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL'

export interface Activity {
  id: number
  homeId: number
  deviceId: number | null
  roomId: number | null
  type: ActivityType
  severity: ActivitySeverity
  message: string
  meta: Record<string, unknown>
  isRead: boolean
  createdAt: string
}

export interface Dashboard {
  stats: {
    homes: number
    rooms: number
    devices: number
    activeDevices: number
    currentWatts: number
    energyTodayKwh: number
    avgTemperature: number
    humidity: number
    activeRules: number
  }
  rooms: Room[]
  devices: Device[]
  recentActivities: Activity[]
  energySeries: { label: string; kwh: number }[]
  deviceStatus: { label: string; value: number }[]
  scenario: string | null
  simulationRunning: boolean
  simClockMinutes: number
}

export interface TimeSeriesPoint {
  label: string
  kwh: number
  cost: number
}
