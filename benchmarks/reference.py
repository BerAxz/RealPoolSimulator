"""Independent offline oracle, Python 3.12 + pooltool-billiards 0.4.4."""
import json
import numpy as np
import pooltool as pt
from pooltool import constants
from pooltool.physics.evolve import evolve_ball_motion
from pooltool.physics.resolve.ball_cushion.mathavan_2010.model import solve

assert pt.__version__ == "0.4.4"
r = 0.028575
samples = []
for x, y, spin in [(0, 1, 0), (0.5, 1, 0), (0.5, 1, 20), (0.5, 1, -20), (1, 1, 0)]:
    out = solve(0.1701, r, 1.27*r, 0.75, 0.2, 0.14, float(x), float(y),
                0., 0., float(spin), 5000, 0.0001)
    samples.append({"input": [x, y, spin], "output": list(out)})
rvw, _ = evolve_ball_motion(constants.sliding,
    np.array([[0., 0., r], [1., 0., 0.], [0., 0., 0.]]),
    r, 0.1701, 0.2, 0., 0.01, 9.81, 0.4)
print(json.dumps({"pooltool": pt.__version__, "cushion": samples,
                  "cloth": rvw.tolist()}, indent=2))
