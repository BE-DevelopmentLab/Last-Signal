import re,glob,os
T='';
for f in sorted(glob.glob('data/g/gutenberg/*.txt')):
    b=os.path.basename(f)
    if 'bible' in b or 'shakes' in b or 'milton' in b or 'blake' in b or 'whitman' in b: continue
    T+=re.sub('[^A-Z]','',open(f,encoding='latin1').read().upper())
open('data/train.txt','w').write(T)
msgs="""Situation report. Enemy patrol of twelve men and two trucks moving north on the river road at dawn. They stopped at the bridge for an hour and searched the farm houses on the east side. We remain hidden in the woods above the mill. We have food for four days and medicine for two wounded. Request instructions on whether to move the camp or wait for the supply team to return.
The convoy leaves the rail yard every second night with fuel and ammunition. Guards change at midnight and the north gate is weak. Our contact in the town says the officer in charge can be bribed with whiskey and cigarettes. We need six people and one truck to take the depot. Do not use the highway because there is a checkpoint at the crossing with a drone team.
Meet the courier at the old church after dark. He will carry a red lantern and ask about the weather in Kansas. Answer that the wheat is tall this year. If he gives the wrong reply walk away and do not return to camp until morning. The doctor needs bandages, clean water and antibiotics for the children. Three families arrived from the valley and one of them may be working for the enemy.
The repeater on the ridge has lost power after the storm. Send two men with a battery and a new antenna before the next snow falls. We heard aircraft over the lake last night and voices on the old channel. Keep all transmissions short and change the code tomorrow. The radio room must stay silent until the patrols leave the valley. Tell the farmers to move their cattle south and bury the grain.
We found an air defense site on the hill behind the school. It has four launchers and one radar truck with about thirty soldiers in tents. The generators run all night and fuel arrives on Tuesday. The beach to the south has no mines that we can see and the tide is high at six in the morning. Pass this to the ships as soon as the link is open and wait for their answer."""
open('data/test.txt','w').write(re.sub('[^A-Z]','',msgs.upper()))
w=[x.strip().upper() for x in open('data/words.txt')]
open('data/w.txt','w').write('\n'.join(x for x in w if 4<=len(x)<=10))
print(len(T),len(open('data/test.txt').read()),len(open('data/w.txt').read().split()))
