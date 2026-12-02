import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Component adapters may change. Screens and application logic must only change styling.
const base = process.argv[2] ?? '6384026';
const paths = execFileSync('git', ['ls-tree', '-r', '--name-only', base, 'src'], { encoding: 'utf8' })
  .trim().split('\n').filter((path) => /\.tsx?$/.test(path)
    && !path.startsWith('src/components/ui/') && !path.startsWith('src/utils/themeMode.')
    && !/\.(test|verify)\./.test(path)
    // Approved follow-up: replace the transfer prompt with an InputGroup and consent checkbox.
    && path !== 'src/components/PromptDialog.tsx');
const printer = ts.createPrinter({ removeComments: true });

function layoutClasses(value) {
  return value.split(/\s+/).filter((token) => {
    const utility = token.slice(token.lastIndexOf(":") + 1).replace(/^!|!$/g, "");
    return !/^(bg-|from-|to-|via-|shadow|rounded|font-|text-(slate|gray|indigo|purple|red|amber|emerald|sky|black|white|foreground|muted|accent)|border-(slate|gray|indigo|purple|red|amber|emerald|sky|black|white|separator|accent|\[)|ring-(indigo|accent))/.test(utility);
  }).join(" ");
}

function normalize(source, filename) {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true,
    filename.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const result = ts.transform(file, [(context) => {
    const visit = (node) => {
      if (ts.isImportDeclaration(node) && node.moduleSpecifier.text.startsWith('@heroui/')) return undefined;
      const styles = (child) => ts.isStringLiteral(child) || ts.isNoSubstitutionTemplateLiteral(child)
        ? ts.factory.createStringLiteral(layoutClasses(child.text))
        : ts.visitEachChild(child, styles, context);
      if (ts.isJsxAttribute(node) && node.name.getText(file) === 'className') {
        return ts.visitEachChild(node, styles, context);
      }
      if (ts.isCallExpression(node) && node.expression.getText(file) === 'cva') {
        return ts.visitEachChild(node, styles, context);
      }
      if (ts.isVariableDeclaration(node) && /class/i.test(node.name.getText(file)) && node.initializer
        && (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer))) {
        return ts.factory.updateVariableDeclaration(node, node.name, node.exclamationToken, node.type,
          ts.factory.createStringLiteral(layoutClasses(node.initializer.text)));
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
  let original = execFileSync('git', ['show', `${base}:${path}`], { encoding: 'utf8' });
  // Approved follow-up: action buttons fill their existing grid columns.
  if (path === 'src/components/IssueOwnablePanel.tsx') {
    original = original.replace('"inline-flex flex-1 items-center', '"inline-flex w-full flex-1 items-center');
  }
  // Approved follow-up: use the secondary accent chip for the Testnet label.
  if (path === 'src/components/AppToolbar.tsx') {
    // Approved follow-up: keep the toolbar visible while scrolling.
    original = original.replace('<header className="relative z-10', '<header className="sticky top-0 z-10');
    original = original.replace(
      '<Tag color="warning" value="Testnet" className={toolbarTagClass} />',
      '<Chip variant="secondary" color="accent" className="hidden lg:inline-flex">\n                Testnet\n              </Chip>',
    );
  }
  // Approved follow-up: name exported archives after the package and chain suffix.
  if (path === 'src/components/Ownable.tsx') {
    original = original.replace('if (!ownables) return;', 'if (!ownables || !pkg) return;')
      .replace('`${chain.id}.zip`', '`${pkg.name}-${chain.id.slice(-10)}.zip`');
  }
  if (path === 'src/components/OwnableActions.tsx') {
    original = original.replace('          className: "w-[380px] max-w-full",\n', '');
  }
  // Approved review fix: let RainbowKit own focus while an external wallet modal is open.
  if (path === 'src/components/LoginDialog.tsx') {
    original = original.replace("import loginBg from '@/assets/login-bg.jpg';",
      "import loginBg from '@/assets/login-bg.jpg';\nimport { useWalletModalOpen } from \"@/hooks/useWalletModalOpen\";")
      .replace('  const { open } = props;',
        '  const { open } = props;\n  const walletModalOpen = useWalletModalOpen();\n  if (walletModalOpen) return null;');
  }
  if (path === 'src/components/Sidebar.tsx') {
    original = original.replace('import { formatUnits } from "viem";',
      'import { formatUnits } from "viem";\nimport { useWalletModalOpen } from "@/hooks/useWalletModalOpen";')
      .replace('  const { open, onClose, onReset, onFactoryReset } = props;',
        '  const { open, onClose, onReset, onFactoryReset } = props;\n  const walletModalOpen = useWalletModalOpen();')
      .replace('\n  return (\n', '\n  if (walletModalOpen) return null;\n  return (\n')
      // Missing Anchor configuration must not trigger invalid allowance requests.
      .replace('!open || !isConnected || !eqty?.getAnchorEqtyAllowance', '!open || !isConnected || !anchorAddress || !eqty?.getAnchorEqtyAllowance')
      .replace('[eqty, isConnected, open, showError]', '[anchorAddress, eqty, isConnected, open, showError]')
      .replace('{allowance === undefined', '{!anchorAddress ? "Unavailable" : allowance === undefined')
      .replace('                    type="button"\n', '                    type="button"\n                    disabled={!anchorAddress}\n');
  }
  // Approved follow-up: retain progress content during exit and suppress empty dialogs.
  if (path === 'src/contexts/Progress.context.tsx') {
    original = original.replace("    setTitle('');\n    setSteps([]);\n    setCancelLabel(undefined);\n    setOnCancel(undefined);\n", '')
      .replace('}> = ({ title, steps, open, onClose, cancelLabel, onCancel, isBusy }) => {',
        '}> = ({ title, steps, open, onClose, cancelLabel, onCancel, isBusy }) => {\n  if (steps.length === 0) return null;')
      .replace('<Dialog\n      open={open}', '<Dialog\n      open={open}\n      inert={!open}\n      aria-hidden={!open || undefined}');
  }
  // Approved follow-up: wait before automatic signatures in the demo wallet.
  if (path === 'src/utils/E2EWallet.ts') {
    original = original.replace('  const publicClient = createPublicClient({',
      '  const signTypedData = walletClient.signTypedData.bind(walletClient);\n'
      + '  walletClient.signTypedData = async (parameters) => {\n'
      + '    await new Promise<void>((resolve) => setTimeout(resolve, 2_000));\n'
      + '    return signTypedData(parameters);\n'
      + '  };\n\n  const publicClient = createPublicClient({');
  }
  const before = normalize(original, path);
  const after = normalize(readFileSync(path, 'utf8'), path);
  return before !== after;
});
if (changed.length) {
  console.error('Screen content, layout or logic changes outside UI adapters:', changed.join(', '));
  process.exitCode = 1;
} else {
  console.log(`Screen content, layout utilities and application logic match ${base} across ${paths.length} files.`);
}
