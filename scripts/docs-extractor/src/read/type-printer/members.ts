import type { ParsedTypeMember } from '#model';
import { isPreservedReactAlias } from '#read/type-printer/branches';
import { Node, type Type, type ts } from 'ts-morph';

/**
 * The union as it was written, e.g. `ReactNode | Ref<T> | undefined`.
 *
 * `getUnionTypes()` returns the flattened union, which expands `ReactNode` and
 * `Ref<T>` into their members. TypeScript keeps the written members on the
 * union's `origin`, which is what `type.getText()` prints from. A member that is
 * itself a union is opened again unless {@link keepsUnionName} keeps it by name.
 *
 * ponytail: `origin` and ts-morph's `compilerFactory` are both internal. If either
 * moves in an upgrade, this falls back to the flattened union and aliases expand
 * again; the extract tests for ReactNode and Ref catch that.
 */
export function writtenUnionMembers(type: Type): Type[] {
    const origin = (type.compilerType as { origin?: ts.Type }).origin;
    const factory = (
        type as unknown as { _context?: { compilerFactory?: { getType(t: ts.Type): Type } } }
    )._context?.compilerFactory;

    const members =
        origin?.isUnion() && factory
            ? origin.types.map((member) => factory.getType(member))
            : type.getUnionTypes();

    return members.flatMap((member) =>
        member.isUnion() &&
        !member.isBoolean() &&
        !keepsUnionName(member) &&
        !isPreservedReactAlias(member)
            ? writtenUnionMembers(member)
            : [member],
    );
}

/**
 * A named union of other types, `type Padding = number | {…}`, reads by its name
 * wherever it appears. Everything else is opened: a union with no name, one that
 * only lists values (`type Side = 'top' | 'bottom'`), and a generic one such as
 * Base UI's `ClassNameParams<State>`, whose name hides what it takes.
 */
export function keepsUnionName(type: Type): boolean {
    return (
        type.isUnion() &&
        !type.isBoolean() &&
        Boolean(type.getAliasSymbol()) &&
        type.getAliasTypeArguments().length === 0 &&
        !isLiteralUnion(type)
    );
}

/** Every value is spelled out: `"sm" | "md"`, `1 | 2`, `boolean | "auto"`, `"on" | undefined`. */
function isLiteralUnion(type: Type): boolean {
    return type
        .getUnionTypes()
        .every(
            (member) =>
                member.isLiteral() ||
                member.isBooleanLiteral() ||
                member.isUndefined() ||
                member.isNull(),
        );
}

export function kindOf(type: Type): ParsedTypeMember['kind'] {
    if (type.isUndefined()) return 'undefined';
    if (type.isStringLiteral()) return 'string-literal';
    if (type.getCallSignatures().length > 0) return 'function';
    return 'other';
}

/** TypeScript prints `null` and then `undefined` after every other member. */
function nullishRank(member: ParsedTypeMember): number {
    if (member.kind === 'undefined') return 2;
    return member.text === 'null' ? 1 : 0;
}

/**
 * Printed members as TypeScript lists them at the top level: `true | false` reads as
 * one `boolean`, members that print the same are listed once, `null | undefined` last.
 */
export function tidyMembers(members: ParsedTypeMember[]): ParsedTypeMember[] {
    const texts = new Set(members.map((member) => member.text));
    if (texts.has('true') && texts.has('false')) {
        members = members
            .filter((member) => member.text !== 'true')
            .map((member) => (member.text === 'false' ? { ...member, text: 'boolean' } : member));
    }

    const unique = [...new Map(members.map((member) => [member.text, member])).values()];

    return unique.sort((a, b) => nullishRank(a) - nullishRank(b));
}

/**
 * String literal values in the order the source writes them at `location`. TypeScript
 * lists a literal union by when each value was first created anywhere in the program,
 * so unrelated code that mentions `"focus"` first reorders a Tooltip prop.
 *
 * Follows a type node through unions, parentheses, intersections, type arguments, aliases
 * (imported ones too) and `typeof REASONS.x`. A recipe variant prop is declared by its
 * `size: { sm, md, … }` entry, so those keys are read instead, minus boolean `true`/`false`.
 * Empty when nothing is found, which leaves TypeScript's order alone.
 */
export function writtenLiteralOrder(location: Node | undefined): string[] {
    if (!location) return [];
    let order = literalOrders.get(location.compilerNode);
    if (!order) literalOrders.set(location.compilerNode, (order = readLiteralOrder(location)));
    return order;
}

/** A prop's location is read once per member it prints, so its order is read once. */
const literalOrders = new WeakMap<ts.Node, string[]>();

function readLiteralOrder(location: Node): string[] {
    const order = new Set<string>();
    const visited = new Set<Node>();

    const visit = (node: Node | undefined): void => {
        if (!node || visited.has(node)) return;
        visited.add(node);

        if (Node.isLiteralTypeNode(node) || Node.isTypeQuery(node)) {
            const type = node.getType();
            if (type.isStringLiteral()) order.add(String(type.getLiteralValue()));
        } else if (Node.isTypeReference(node)) {
            const symbol = node.getTypeName().getSymbol();
            const target = symbol?.isAlias() ? symbol.getAliasedSymbol() : symbol;
            for (const declaration of target?.getDeclarations() ?? []) {
                if (Node.isTypeAliasDeclaration(declaration)) visit(declaration.getTypeNode());
            }
            node.getTypeArguments().forEach(visit);
        } else if (Node.isUnionTypeNode(node) || Node.isIntersectionTypeNode(node)) {
            node.getTypeNodes().forEach(visit);
        } else if (Node.isParenthesizedTypeNode(node)) {
            visit(node.getTypeNode());
        }
    };

    const initializer = Node.isPropertyAssignment(location) ? location.getInitializer() : undefined;
    if (Node.isObjectLiteralExpression(initializer)) {
        for (const property of initializer.getProperties()) {
            const key = property.getSymbol()?.getName();
            if (key && key !== 'true' && key !== 'false') order.add(key);
        }
    } else if (Node.isTyped(location) || Node.isTypeAliasDeclaration(location)) {
        visit(location.getTypeNode());
    }

    return [...order];
}

/**
 * Items whose `valueOf` is a string move into `order`; values `order` does not list follow
 * in their current order. Every other item keeps its slot.
 */
export function inWrittenOrder<T>(
    items: T[],
    order: string[],
    valueOf: (item: T) => string | undefined,
): T[] {
    const rank = (item: T) => {
        const index = order.indexOf(valueOf(item)!);
        return index === -1 ? order.length : index;
    };
    const sorted = items
        .filter((item) => valueOf(item) !== undefined)
        .sort((a, b) => rank(a) - rank(b));
    let next = 0;
    return items.map((item) => (valueOf(item) === undefined ? item : sorted[next++]));
}
