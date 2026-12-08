import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const UTILS_PATH = resolve(process.cwd(), 'GMScripts/New_Python/Utils.py')

let available = true
try {
  execFileSync('python3', ['--version'], { stdio: 'ignore' })
} catch {
  available = false
}

function checkUtilsCompatibility(): string {
  const probe = String.raw`
import contextlib
import importlib.util
import io
import sys

path = sys.argv[1]
spec = importlib.util.spec_from_file_location('Utils', path)
module = importlib.util.module_from_spec(spec)
with contextlib.redirect_stdout(io.StringIO()):
    spec.loader.exec_module(module)

names = sorted(
    name for name in vars(module.Utils)
    if not name.startswith('_') and callable(getattr(module.Utils, name))
)
assert names
for name in names:
    assert hasattr(module, name), name
    assert getattr(module, name) is getattr(module.Utils, name), name

print(len(names))
`
  return execFileSync('python3', ['-c', probe, UTILS_PATH], {
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

describe.runIf(available)('Utils 模块兼容接口', () => {
  it('模块级函数与 Utils 静态方法是同一个 callable', () => {
    expect(Number(checkUtilsCompatibility())).toBeGreaterThan(0)
  })

  // Lowercase `import utils` resolution is exercised by the native Scripts
  // importer tests; it is not a contract of this standalone Python file.
})
