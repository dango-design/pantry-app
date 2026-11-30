// A Babel plugin for the component tests only (see jest.config.js). It turns
//   import('./Screen')
// into
//   Promise.resolve().then(() => require('./Screen'))
// so React.lazy() screens load in Jest. On the phone, Metro handles import() itself.
// Jest can run import() only with Node's --experimental-vm-modules, and then lazy()
// gets the CommonJS module wrapped in an extra `default`, which React rejects.

module.exports = function dynamicImportToRequire({ types: t }) {
  function replace(path, source) {
    path.replaceWith(
      t.callExpression(t.memberExpression(t.callExpression(t.memberExpression(t.identifier('Promise'), t.identifier('resolve')), []), t.identifier('then')), [
        t.arrowFunctionExpression([], t.callExpression(t.identifier('require'), [source])),
      ])
    )
  }
  return {
    name: 'jest-dynamic-import-to-require',
    visitor: {
      // How Babel 7 parses import() by default
      CallExpression(path) {
        if (path.node.callee.type === 'Import') replace(path, path.node.arguments[0])
      },
      // How it parses import() with createImportExpressions (the default in Babel 8)
      ImportExpression(path) {
        replace(path, path.node.source)
      },
    },
  }
}
