import type { ParsedComponent, ParsedProp } from '#model';
import { createDefaultValueReader } from '#read/default-values';
import { type PublicNames, createPublicNames } from '#read/public-names';
import { classifyPropSource, isProjectOwned } from '#read/source-classifier';
import { type TypePrinter, createTypePrinter } from '#read/type-printer/printer';
import { type Reporter, silentReporter } from '#reporter';
import type {
    InterfaceDeclaration,
    ModuleDeclaration,
    SourceFile,
    Symbol as TsSymbol,
    TypeAliasDeclaration,
    VariableDeclaration,
} from 'ts-morph';
import { ModuleDeclarationKind, Node, Project, ts } from 'ts-morph';

function findComponentValueDeclaration(
    namespace: ModuleDeclaration,
): VariableDeclaration | undefined {
    const valueDeclaration = namespace.getSymbol()?.getValueDeclaration();
    return Node.isVariableDeclaration(valueDeclaration) ? valueDeclaration : undefined;
}

function getComponentDescription(
    componentImplementation: VariableDeclaration | undefined,
): string | undefined {
    const variableStatement = componentImplementation?.getVariableStatement();
    if (!variableStatement) return undefined;

    const jsDocs = variableStatement.getJsDocs();
    if (jsDocs.length === 0) return undefined;

    return jsDocs.at(-1)?.getDescription().trim() || undefined;
}

function getExportedNamespaces(sourceFile: SourceFile): ModuleDeclaration[] {
    return sourceFile
        .getModules()
        .filter(
            (moduleDecl) =>
                moduleDecl.getDeclarationKind() === ModuleDeclarationKind.Namespace &&
                moduleDecl.isExported(),
        );
}

function isExportedProps(declaration: TypeAliasDeclaration | InterfaceDeclaration): boolean {
    return declaration.getName() === 'Props' && declaration.isExported();
}

function findExportedProps(
    namespace: ModuleDeclaration,
): TypeAliasDeclaration | InterfaceDeclaration | undefined {
    return (
        namespace.getTypeAliases().find(isExportedProps) ??
        namespace.getInterfaces().find(isExportedProps)
    );
}

const isOwn = (declaration: Node) => isProjectOwned(declaration.getSourceFile().getFilePath());

/** Base UI tags props it keeps out of its own docs (the internal `id`) with `@ignore`. A vapor-ui re-declaration brings the prop back. */
function isIgnored(symbol: TsSymbol): boolean {
    const declarations = symbol.getDeclarations();
    if (declarations.some(isOwn)) return false;

    return declarations.some((declaration) =>
        ts.getJSDocTags(declaration.compilerNode).some((tag) => tag.tagName.text === 'ignore'),
    );
}

/**
 * An aria-* prop that vapor-ui re-declares on top of React's AriaAttributes merges
 * into one symbol whose first declaration is React's. Count it as vapor's own.
 */
function ownsAriaDeclaration(symbol: TsSymbol): boolean {
    return symbol.getName().startsWith('aria-') && symbol.getDeclarations().some(isOwn);
}

function getPropDescription(symbol: TsSymbol): string | undefined {
    return symbol
        .getDeclarations()
        .sort((a, b) => Number(isOwn(b)) - Number(isOwn(a)))
        .map((declaration) =>
            ts
                .displayPartsToString(
                    declaration.getSymbol()?.compilerSymbol.getDocumentationComment(undefined),
                )
                .trim(),
        )
        .find(Boolean);
}

function getDeclarationPaths(symbol: TsSymbol): string[] {
    return [
        ...new Set(
            symbol
                .getDeclarations()
                .map((declaration) => declaration.getSourceFile().getFilePath()),
        ),
    ];
}

function extractParsedProp(
    symbol: TsSymbol,
    declNode: Node,
    printer: TypePrinter,
    readDefault: (symbol: TsSymbol) => string | undefined,
): ParsedProp {
    const name = symbol.getName();

    return {
        name,
        ...printer.members(symbol.getTypeAtLocation(declNode), declNode),
        isOptional: symbol.isOptional(),
        isIgnored: isIgnored(symbol),
        source: classifyPropSource(symbol),
        declarationPaths: getDeclarationPaths(symbol),
        ownsAria: ownsAriaDeclaration(symbol),
        description: getPropDescription(symbol),
        defaultValue: readDefault(symbol),
    };
}

/**
 * Bodies of the public vapor-ui type names the props print. A name is printed once per
 * component; names inside a body are not followed.
 */
function getTypeRefs(
    props: ParsedProp[],
    location: Node,
    publicNames: PublicNames,
    printer: TypePrinter,
): Record<string, string> {
    const names = new Set(props.flatMap((prop) => prop.typeRefs));

    return Object.fromEntries(
        [...names].flatMap((name) => {
            const type = publicNames.typeOf(name);
            return type ? [[name, printer.definition(type, location)]] : [];
        }),
    );
}

function extractParsedComponent(
    namespace: ModuleDeclaration,
    publicNames: PublicNames,
    reporter: Reporter,
): ParsedComponent | null {
    const namespaceName = namespace.getName();
    const exportedProps = findExportedProps(namespace);
    if (!exportedProps) return null;

    const componentImplementation = findComponentValueDeclaration(namespace);
    const allSymbols = exportedProps.getType().getProperties();
    const readDefault = createDefaultValueReader(componentImplementation);

    reporter.debug(`${namespaceName}: ${allSymbols.length} symbols`);

    const printer = createTypePrinter({ publicNames, namespace: namespaceName });
    const props = allSymbols.map((symbol) => {
        const declNode = symbol.getDeclarations()[0] ?? exportedProps;
        return extractParsedProp(symbol, declNode, printer, readDefault);
    });

    return {
        name: namespaceName,
        description: getComponentDescription(componentImplementation),
        props,
        typeRefs: getTypeRefs(props, exportedProps, publicNames, printer),
    };
}

/** `failures` names the namespaces that threw while being read; they are not in `components`. */
function parseSourceFile(
    sourceFile: SourceFile,
    reporter: Reporter = silentReporter,
): { components: ParsedComponent[]; failures: string[] } {
    const publicNames = createPublicNames(sourceFile, reporter);
    const namespaces = getExportedNamespaces(sourceFile);
    const parsedComponents: ParsedComponent[] = [];
    const failures: string[] = [];

    reporter.debug(`Found ${namespaces.length} namespaces in ${sourceFile.getFilePath()}`);

    for (const namespace of namespaces) {
        try {
            const parsed = extractParsedComponent(namespace, publicNames, reporter);
            if (parsed) {
                parsedComponents.push(parsed);
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            reporter.warn(`Failed to extract props for ${namespace.getName()}: ${message}`);
            failures.push(namespace.getName());
        }
    }

    return { components: parsedComponents, failures };
}

/** Reads component files against one TypeScript program; ts-morph stays inside `read/`. */
export function createComponentReader(tsconfigPath: string) {
    const project = new Project({ tsConfigFilePath: tsconfigPath });
    return (filePath: string, reporter?: Reporter) =>
        parseSourceFile(project.addSourceFileAtPath(filePath), reporter);
}
