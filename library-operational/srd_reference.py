"""Small independent reference pilot, not the RPG Extractor or production engine."""
def integer(v,low,high):
    if type(v) is not int or not low <= v <= high: raise ValueError("input outside pilot range")
    return v
def ability_modifier(score):
    return (integer(score,1,30)-10)//2
def proficiency_bonus(level):
    return 2+(integer(level,1,20)-1)//4
def spell_save_dc(modifier,bonus):
    return 8+integer(modifier,-5,10)+integer(bonus,2,6)
def spell_attack_bonus(modifier,bonus):
    return integer(modifier,-5,10)+integer(bonus,2,6)
MECHANICS={"ability_modifier":ability_modifier,"proficiency_bonus":proficiency_bonus,"spell_save_dc":spell_save_dc,"spell_attack_bonus":spell_attack_bonus}
