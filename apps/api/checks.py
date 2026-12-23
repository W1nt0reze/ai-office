"""Interpret a small, pure subset of Python without executing generated modules."""
import ast
import operator

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
       ast.FloorDiv: operator.floordiv, ast.Mod: operator.mod}


def check(code, name, args, cases):
    def value(node, env):
        if isinstance(node, ast.Name):
            return env[node.id]
        if isinstance(node, ast.Constant) and type(node.value) is int:
            return node.value
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
            return -value(node.operand, env)
        if isinstance(node, ast.BinOp):
            return OPS[type(node.op)](value(node.left, env), value(node.right, env))
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and not node.keywords:
            return {'min':min,'max':max,'abs':abs}[node.func.id](*(value(a, env) for a in node.args))
        raise ValueError()

    try:
        fn, = ast.parse(code).body
        if not isinstance(fn, ast.FunctionDef) or fn.name != name or fn.decorator_list:
            raise ValueError()
        if [a.arg for a in fn.args.args] != args or fn.args.vararg or fn.args.kwarg or fn.args.kwonlyargs or fn.args.posonlyargs:
            raise ValueError()
        body, = fn.body
        if not isinstance(body, ast.Return):
            raise ValueError()
        results = [value(body.value, dict(zip(args, inputs))) == expected for inputs, expected in cases]
        return all(results), f'Пройдено тестов: {sum(results)} из {len(results)}'
    except (SyntaxError, ValueError, TypeError, KeyError, ArithmeticError, RecursionError):
        return False, 'Функция не соответствует разрешённому формату или вычисление завершилось ошибкой.'

