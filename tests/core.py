import json, sys, unittest, tempfile, io, zipfile
from pathlib import Path
from unittest.mock import patch
from contextlib import closing
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import app

class Checks(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        app.DB=Path(self.tmp.name)/'notes.db'
        app.KEY='mock'
        self.data={'source':'Тема','history':[['вопрос','ответ']]*5,'question':'Как?'}
    def test_store(self):
        app.save({'library':['Текст'],'rev':0})
        with closing(app.database()) as db:
            rev,s=db.execute('SELECT rev,body FROM library').fetchone()
        self.assertEqual((rev,json.loads(s)),(1,['Текст']))
    def test_conflict(self):
        app.save({'library':[],'rev':0})
        with self.assertRaises(ValueError):app.save({'library':[3],'rev':0})
    def test_docx(self):
        b=io.BytesIO()
        with zipfile.ZipFile(b,'w') as z:
            z.writestr('word/document.xml','<doc xmlns="urn:word"><p><t>А</t><t>Б</t></p><p><t>В</t></p></doc>')
        self.assertEqual(app.document(b.getvalue()),'АБ\nВ')
    def test_history(self):
        with patch.object(app,'urlopen',return_value=io.BytesIO(b'{"choices":[{"message":{"content":" ok "}}]}')) as call:
            self.assertEqual(app.answer(self.data),'ok')
            m=json.loads(call.call_args.args[0].data)['messages']
            self.assertEqual([x['role'] for x in m],['system']+['user','assistant']*3+['user'])
            self.assertIn('Тема',m[-1]['content'])
    def test_timeout(self):
        with patch.object(app,'urlopen',side_effect=TimeoutError):
            with self.assertRaises(TimeoutError):app.answer(self.data)
    def test_no_key(self):
        app.KEY=None
        with self.assertRaises(ValueError):app.answer(self.data)
    def test_empty(self):
        with patch.object(app,'urlopen',return_value=io.BytesIO(b'{"choices":[{"message":{"content":""}}]}')):
            with self.assertRaises(ValueError):app.answer(self.data)
if __name__=='__main__': unittest.main(verbosity=2)

