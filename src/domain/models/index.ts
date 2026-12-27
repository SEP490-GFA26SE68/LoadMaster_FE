export { obstacleToBox, placementToBox } from './box-adapters'
export { DEFAULT_MAX_COG_OFFSET_RATIO, MAX_COG_OFFSET_RATIO_CEILING } from './cog-offset'
export { MODEL_ISSUE_CODES, type ModelIssueCode } from './issue-codes'
export {
  optimizationRequestSchema,
  optimizationResultSchema,
  packagePlacementSchema,
  type OptimizationRequest,
  type OptimizationResult,
  type PackagePlacement,
  type UnplacedPackage,
} from './optimization'
export { PLAN_LABELS, PLAN_OBJECTIVES, planLabelAt, type PlanLabel, type PlanObjective } from './plan-objective'
export { cargoPackageSchema, HANDLING_CLASSES, type CargoPackage, type FragilityLevel, type HandlingClass, type OrientationCode } from './package'
export {
  vehicleConfigSchema,
  type VehicleAxle,
  type VehicleConfig,
  type VehicleObstacle,
} from './vehicle'
