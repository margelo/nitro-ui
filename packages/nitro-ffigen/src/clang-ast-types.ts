/**
 * The subset of Clang's `-ast-dump=json` output consumed by the generator.
 * These types describe the parsed C declarations.
 */
export interface AstType {
  qualType: string;
}

export interface AstNode {
  kind: string;
  name?: string;
  type?: AstType;
  decl?: AstNode;
  inner?: AstNode[];
  value?: string;
  variadic?: boolean;
}
