export enum FindingClassification {
    EXTERNAL = 'EXTERNAL',
    INTERNAL = 'INTERNAL',
}

export enum FindingAssignmentMode {
    DIRECT_CONTRACTOR = 'DIRECT_CONTRACTOR',
    INTERNAL_POOL = 'INTERNAL_POOL',
}

export enum FindingStatus {
    DRAFT = 'DRAFT',
    SUBMITTED = 'SUBMITTED',
    APPROVED = 'APPROVED',
    RETURNED = 'RETURNED',
    REJECTED = 'REJECTED',
    AWAITING_RESPONSE = 'AWAITING_RESPONSE',
    RESPONSE_SUBMITTED = 'RESPONSE_SUBMITTED',
    UNDER_VERIFICATION = 'UNDER_VERIFICATION',
    VERIFIED_RETURNED = 'VERIFIED_RETURNED',
    EXTENDED = 'EXTENDED',
    CLOSED = 'CLOSED',
    WITHDRAWN = 'WITHDRAWN',
}

export enum FindingPotentialConsequence {
    MINOR = 'Minor',
    MODERATE = 'Moderate',
    SERIOUS = 'Serious',
    NA = 'N/A',
}

export enum FindingProjectPhase {
    CONSTRUCTION = 'Construction',
    COMMISSIONING = 'Commissioning',
}