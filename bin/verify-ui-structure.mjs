import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Component adapters may change. Screens and application logic must only change styling.
const base = process.argv[2] ?? '6384026';
const paths = execFileSync('git', ['ls-tree', '-r', '--name-only', base, 'src'], { encoding: 'utf8' })
  .trim().split('\n').filter((path) => /\.tsx?$/.test(path)
    && !path.startsWith('src/components/ui/') && !path.startsWith('src/utils/themeMode.')
    && !/\.(test|verify)\./.test(path));
const printer = ts.createPrinter({ removeComments: true });

function normalize(source, filename) {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true,
    filename.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const result = ts.transform(file, [(context) => {
    const visit = (node) => {
      if (ts.isImportDeclaration(node) && node.moduleSpecifier.text.startsWith('@heroui/')) return undefined;
      if (ts.isJsxAttribute(node) && ['className', 'style'].includes(node.name.getText(file))) return undefined;
      if (ts.isCallExpression(node) && node.expression.getText(file) === 'cva') {
        return ts.factory.createStringLiteral('STYLE');
      }
      if (ts.isVariableDeclaration(node) && /class/i.test(node.name.getText(file)) && node.initializer
        && (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer))) {
        return ts.factory.updateVariableDeclaration(node, node.name, node.exclamationToken, node.type,
          ts.factory.createStringLiteral('STYLE'));
      }
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxClosingElement(node))
        && node.tagName.getText(file) === 'Input') {
        if (ts.isJsxSelfClosingElement(node)) return ts.factory.updateJsxSelfClosingElement(node,
          ts.factory.createIdentifier('input'), node.typeArguments, ts.visitNode(node.attributes, visit));
      }
      return ts.visitEachChild(node, visit, context);
    };
    return (node) => ts.visitNode(node, visit);
  }]);
  const output = printer.printFile(result.transformed[0]);
  result.dispose();
  return output;
}

const changed = paths.filter((path) => {
  const original = execFileSync('git', ['show', `${base}:${path}`], { encoding: 'utf8' });
  return normalize(original, path) !== normalize(readFileSync(path, 'utf8'), path);
});
if (changed.length) {
  console.error('Non-styling changes outside UI adapters:', changed.join(', '));
  process.exitCode = 1;
} else {
  console.log(`Screen content, structure and application logic match ${base} across ${paths.length} files.`);
}
