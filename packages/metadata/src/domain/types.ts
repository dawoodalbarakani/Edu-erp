export type IrFieldType =
  | 'string'
  | 'text'
  | 'integer'
  | 'decimal'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'selection'
  | 'many2one'
  | 'one2many'
  | 'many2many'
  | 'json';

export interface IrSelectionOption {
  value: string;
  labelEn: string;
  labelAr: string;
}

export interface IrFieldDef {
  name: string;
  labelEn: string;
  labelAr: string;
  fieldType: IrFieldType;
  required?: boolean;
  readonly?: boolean;
  searchable?: boolean;
  sortable?: boolean;
  defaultValue?: unknown;
  defaultExpr?: string;
  computedExpr?: string;
  targetModel?: string;
  options?: IrSelectionOption[];
  isCustom?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
}

export interface IrRelationDef {
  name: string;
  sourceModel: string;
  targetModel: string;
  kind: 'many2one' | 'one2many' | 'many2many';
  foreignKey: string;
  onDelete: 'restrict' | 'cascade' | 'set_null';
}

export interface IrModelDef {
  code: string; // e.g. 'base.company', 'school.student'
  moduleCode: string;
  labelEn: string;
  labelAr: string;
  tableName?: string;
  isDynamicOnly: boolean;
  supportsAudit: boolean;
  supportsAttachments: boolean;
  supportsWorkflow: boolean;
  supportsCustomFields: boolean;
  searchFields: string[];
  fields: IrFieldDef[];
  relations?: IrRelationDef[];
}

export interface DynamicRecordPayload {
  id: string;
  tenantId: string;
  modelCode: string;
  branchId?: string;
  state?: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
