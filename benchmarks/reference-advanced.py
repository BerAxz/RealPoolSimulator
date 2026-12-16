"""Numerical oracle only. Reproduce with the environment of reference.py."""
import json
import numpy as np
import pooltool as pt
from pooltool.physics.resolve.stick_ball.squirt import get_squirt_angle
from pooltool.physics.resolve.ball_ball.frictional_inelastic import _resolve_ball_ball
from pooltool.physics.resolve.ball_ball.friction import AlciatoreBallBallFriction
from pooltool.physics.resolve.ball_cushion.mathavan_2010.model import solve

assert pt.__version__ == "0.4.4"
m, r, end = 0.1701, 0.028575, 0.170097/30
data = {"version": pt.__version__, "squirt": [], "throw": [], "rail": []}
for x in [-.45, -.3, -.15, 0., .15, .3, .45]:
    data["squirt"].append([x, get_squirt_angle(m, end, -x, 1.)])
for speed in [.5, 1., 2.]:
    for spin in [-40., -10., 10., 40.]:
        a = pt.Ball.create("a", xy=(0, 0))
        b = pt.Ball.create("b", xy=(2*r, 0))
        a.state.rvw[1] = [speed, 0., 0.]
        a.state.rvw[2] = [0., 0., spin]
        mu = AlciatoreBallBallFriction().calculate_friction(a, b)
        _, obj = _resolve_ball_ball(a.state.rvw.copy(), b.state.rvw.copy(), r, mu, .95)
        data["throw"].append([speed, spin, mu, *obj[1, :2]])
        v = solve(m, r, 1.27*r, .75, .2, .14, .5*speed, speed,
                  0., 0., spin, 5000, .0001)
        data["rail"].append([speed, spin, *v])
print(json.dumps(data, indent=2))
