#!/usr/bin/env python3
"""跨语言校验：用 CPython 的 marshal 读 JS 侧产出的存档，和原档逐节点比对。

这是"游戏能不能读"的最强本地证据——游戏侧就是 CPython 的 marshal.loads。

    python3 tools/verify_with_python.py test/golden/user_1.dat test/golden/js_reencoded.dat
"""
import hashlib
import marshal
import struct
import sys
import zlib

from Crypto.Cipher import AES, DES
from Crypto.Util.Padding import unpad

AES_KEY = bytes.fromhex('6A776E6E415339326E66653953617339326E72534464736E3833536432773820')
AES_IV = bytes.fromhex('6169396439766A6E534E536438663377')
DES_IV = b'd3a6c141'
ENCRYPTED_FIELDS = ('WeaponStore', 'SeasonTask', 'SeasonReward')
CRC16_TABLE = []
for _i in range(256):
    _c = _i
    for _ in range(8):
        _c = (_c >> 1) ^ 0xA002 if _c & 1 else _c >> 1
    CRC16_TABLE.append(_c & 0xFFFF)


def crc16(data):
    crc = 0
    for b in data:
        crc = CRC16_TABLE[(crc & 0xFF) ^ b] ^ (crc >> 8)
    return crc & 0xFFFF


def decode(path):
    raw = open(path, 'rb').read()
    assert raw[:4] == b'EF2S', f'{path}: 文件头不是 EF2S'
    assert raw[4] == 1, f'{path}: 标志字节异常'
    stored_crc = struct.unpack('<H', raw[5:7])[0]
    payload = raw[7:]
    actual_crc = crc16(payload)
    assert stored_crc == actual_crc, f'{path}: CRC16 不符 {stored_crc:#06x} != {actual_crc:#06x}'

    pt = unpad(AES.new(AES_KEY, AES.MODE_CBC, AES_IV).decrypt(payload), 16)
    root = marshal.loads(pt)
    acc = str(root['基础']['AllDlcInfo']['Player'])
    key = hashlib.md5(('GUNFIRE' + acc).encode()).hexdigest()[:8].encode()

    stats = {'fields': [], 'marshal_len': len(pt), 'file_len': len(raw)}

    def sig_ok(plain):
        for n in range(8, 0, -1):
            if len(plain) <= n:
                continue
            md, sg = plain[:-n], plain[-n:]
            exp = hex(zlib.crc32(('GUNFIRE' + acc).encode(), zlib.crc32(md)))[2:].encode()
            if len(exp) == n and exp == sg:
                return md, True
        return plain[:-8], False

    def walk(node, path=''):
        if isinstance(node, dict):
            for k in list(node.keys()):
                v = node[k]
                if k in ENCRYPTED_FIELDS and isinstance(v, bytes):
                    try:
                        plain = unpad(DES.new(key, DES.MODE_CBC, DES_IV).decrypt(v), 8)
                        md, ok = sig_ok(plain)
                        node[k] = marshal.loads(md)
                        stats['fields'].append((f'{path}.{k}', ok))
                    except Exception as e:                       # noqa: BLE001
                        stats['fields'].append((f'{path}.{k}', f'ERR {e}'))
                else:
                    walk(v, f'{path}.{k}')
        elif isinstance(node, (list, tuple)):
            for i, v in enumerate(node):
                walk(v, f'{path}[{i}]')

    walk(root)
    return root, acc, stats


def diff(a, b, path='root', out=None):
    if out is None:
        out = []
    if len(out) > 20:
        return out
    if type(a) is not type(b):
        out.append(f'{path}: 类型不同 {type(a).__name__} != {type(b).__name__}')
        return out
    if isinstance(a, dict):
        ka, kb = set(a.keys()), set(b.keys())
        for k in ka - kb:
            out.append(f'{path}: 右侧缺少键 {k!r}')
        for k in kb - ka:
            out.append(f'{path}: 右侧多出键 {k!r}')
        for k in ka & kb:
            diff(a[k], b[k], f'{path}[{k!r}]', out)
    elif isinstance(a, (list, tuple)):
        if len(a) != len(b):
            out.append(f'{path}: 长度不同 {len(a)} != {len(b)}')
        else:
            for i, (x, y) in enumerate(zip(a, b)):
                diff(x, y, f'{path}[{i}]', out)
    elif a != b:
        out.append(f'{path}: 值不同 {a!r} != {b!r}')
    return out


def main():
    orig_path, js_path = sys.argv[1], sys.argv[2]
    orig, acc_a, st_a = decode(orig_path)
    js, acc_b, st_b = decode(js_path)

    print(f'原档   {orig_path}')
    print(f'  文件 {st_a["file_len"]} 字节 / marshal {st_a["marshal_len"]} 字节 / accountId {acc_a}')
    print(f'  DES 字段: {st_a["fields"]}')
    print(f'JS 产物 {js_path}')
    print(f'  文件 {st_b["file_len"]} 字节 / marshal {st_b["marshal_len"]} 字节 / accountId {acc_b}')
    print(f'  DES 字段: {st_b["fields"]}')

    problems = []
    if acc_a != acc_b:
        problems.append(f'accountId 不同: {acc_a} != {acc_b}')
    for name, ok in st_b['fields']:
        if ok is not True:
            problems.append(f'JS 产物的 DES 字段 {name} 特征码未通过: {ok}')

    d = diff(orig, js)
    if d:
        problems.extend(d)

    print()
    if problems:
        print('❌ 校验失败:')
        for p in problems:
            print('   -', p)
        sys.exit(1)
    print('✅ CPython marshal 读取 JS 产物成功，对象树与原档逐节点相等')
    print('   （游戏侧读档走的就是这条路径）')


if __name__ == '__main__':
    main()
