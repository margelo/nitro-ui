/** Resolved binding descriptions shared by the generator and C adapters. */
export interface Type {
  kind: 'scalar' | 'boolean' | 'pointer' | 'enum' | 'void';
  native: string;
  public: string;
  c: string;
}

export interface Parameter {
  name: string;
  type: Type;
}

export interface FunctionBinding {
  name: string;
  parameters: Parameter[];
  result: Type;
}
