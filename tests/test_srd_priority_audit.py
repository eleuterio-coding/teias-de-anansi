import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"library-operational"))
import srd_priority_audit as a
class Priority(unittest.TestCase):
    def test_tables(self):self.assertEqual([len(a.O[k]) for k in ("weapon","armor","gear")],[38,13,82])
    def test_dex_cap(self):self.assertEqual(a.armor_ac({"ac":"15 + Dex modifier (max 2)","strength":"-","stealth":"Disadvantage"},5,10,True,True,True)["ac"],19)
    def test_negative_dex(self):self.assertEqual(a.armor_ac({"ac":"15 + Dex modifier (max 2)","strength":"-","stealth":"Disadvantage"},-3,10,True,False,False)["ac"],12)
    def test_thrown(self):self.assertEqual(a.weapon_bonus({"group":"Simple Melee Weapons","properties":"Thrown"},3,1,2,True,"ranged","str")["attack"],5)
    def test_invalid_ability(self):
        with self.assertRaises(ValueError):a.weapon_bonus({"group":"Simple Melee Weapons","properties":"Thrown"},3,1,2,True,"ranged","dex")
