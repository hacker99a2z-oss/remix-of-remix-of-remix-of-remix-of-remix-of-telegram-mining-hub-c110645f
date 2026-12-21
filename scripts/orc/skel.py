import numpy as np
# name: (parent, head position)
J={
 'Hips':(None,(0,-0.17,-0.03)),
 'Spine':('Hips',(0,-0.08,-0.04)),
 'Chest':('Spine',(0,0.04,-0.06)),
 'Head':('Chest',(0.01,0.12,-0.03)),
 'RArm':('Chest',(-0.21,0.09,-0.06)),
 'RFore':('RArm',(-0.39,-0.07,-0.10)),
 'RHand':('RFore',(-0.29,-0.19,0.04)),
 'LArm':('Chest',(0.22,0.10,-0.08)),
 'LFore':('LArm',(0.34,-0.01,-0.06)),
 'LHand':('LFore',(0.37,0.0,0.17)),
 'RLeg':('Hips',(-0.12,-0.19,-0.03)),
 'RKnee':('RLeg',(-0.15,-0.30,-0.035)),
 'RFoot':('RKnee',(-0.17,-0.41,-0.04)),
 'LLeg':('Hips',(0.12,-0.19,-0.03)),
 'LKnee':('LLeg',(0.15,-0.30,-0.035)),
 'LFoot':('LKnee',(0.17,-0.41,-0.04)),
}
# tail positions for leaf bones
TAIL={'Head':(0.015,0.26,0.0),'RHand':(-0.25,-0.27,0.08),'LHand':(0.38,0.0,0.30),'RFoot':(-0.19,-0.45,0.08),'LFoot':(0.2,-0.45,0.08)}
NAMES=list(J)
