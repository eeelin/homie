import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import ts from "typescript";

const staged = process.argv.includes("--staged");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const files = staged
  ? git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").split("\0")
    .filter(path => /^(src|schema)\/.*\.ts$/.test(path))
  : ["src", "schema"].flatMap(root => ts.sys.readDirectory(root, [".ts"]));

function moduleRoot(path) {
  return path.split("/").slice(0, 2).join("/");
}

function importSpecifier(node) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return node.moduleSpecifier;
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) return node.argument.literal;
  if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
    return node.moduleReference.expression;
  }
  if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) return node.arguments[0];
}

let violations = 0;
for (const file of files.sort()) {
  const path = file.replaceAll("\\", "/");
  const source = staged ? git("show", `:${path}`) : readFileSync(path, "utf8");
  const tree = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  function visit(node) {
    const specifier = importSpecifier(node);
    if (specifier && ts.isStringLiteralLike(specifier) && /^\.{1,2}\//.test(specifier.text)) {
      const target = posix.normalize(posix.join(posix.dirname(path), specifier.text));
      if (/^(src|schema)\//.test(target) && moduleRoot(path) !== moduleRoot(target)) {
        const alias = `#${target.replace(/^src\//, "")}`;
        const { line, character } = tree.getLineAndCharacterOfPosition(specifier.getStart(tree));
        console.error(`${path}:${line + 1}:${character + 1}: Use "${alias}" for this cross-module import.`);
        violations++;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
}

if (violations) process.exitCode = 1;
else console.log("Import boundaries passed.");
