"""Real desktop/mobile smoke test. Runs against a private temporary save store or public isolated browser storage."""
import argparse, functools, sys, tempfile, threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, expect

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--root',type=Path,required=True,help='ParaPublic or ParanoizeDevLab folder')
    parser.add_argument('--chrome',type=Path,help='Optional path to Chrome/Chromium executable')
    parser.add_argument('--screenshots',type=Path,default=Path('browser-smoke-screenshots'))
    args=parser.parse_args(); root=args.root.resolve()
    args.screenshots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        if (root/'server.py').exists():
            sys.path.insert(0,str(root))
            import server
            server.SAVES=Path(tmp); server.SAVE_FILE=server.SAVES/'roster.json'; server.BACKUP_FILE=server.SAVES/'roster.previous.json'
            http=ThreadingHTTPServer(('127.0.0.1',8765),functools.partial(server.AppHandler,directory=str(root)))
        else:
            http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
        threading.Thread(target=http.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(headless=True,**({'executable_path':str(args.chrome.resolve())} if args.chrome else {}))
                for mode,viewport in [('desktop',{'width':1440,'height':1000}),('mobile',{'width':390,'height':844})]:
                    ctx=browser.new_context(viewport=viewport,is_mobile=mode=='mobile',has_touch=mode=='mobile',device_scale_factor=1)
                    page=ctx.new_page();errors=[]
                    page.on('pageerror',lambda e:errors.append(str(e)))
                    name='Browser QA '+mode
                    def go(file):
                        page.goto(base+file,wait_until='load',timeout=60000)
                    def screenshot(file):
                        page.screenshot(path=str(args.screenshots/f'{mode}-{file}.png'))
                        overflow=page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
                        print(f'{mode} {file}: horizontal page overflow {overflow}px')
                    def select_profile():
                        sel=page.locator('[data-account-picker]');expect(sel.locator('option').filter(has_text=name)).to_have_count(1,timeout=20000)
                        value=sel.locator('option').filter(has_text=name).get_attribute('value')
                        sel.select_option(value);page.locator('[data-account-apply]').click()
                    try:
                        go('index.html');leader=page.locator('[data-account="leader"]');expect(leader).to_be_visible(timeout=20000)
                        leader.fill('81');leader.press('Tab');expect(page.locator('#leaderSlider')).to_have_value('81')
                        page.locator('#researchDetails').evaluate('(el)=>el.open=true')
                        expect(page.locator('#researchControls .researchCard strong').first).to_have_text('Meat Quality')
                        page.locator('#connectionsDetails').evaluate('(el)=>el.open=true')
                        page.locator('#connectionSearch').fill('Bearberry')
                        expect(page.locator('#connectionCards')).to_contain_text('Bear Beatdown')
                        page.once('dialog',lambda dialog:dialog.accept(name))
                        page.locator('[data-account-save]').click()
                        expect(page.locator('[data-account-message]')).to_contain_text('Saved '+name,timeout=20000)
                        screenshot('power')
                        go('upgrade_cost.html');select_profile();expect(page.locator('#costLeader')).to_have_value('81')
                        page.locator('#costMode').select_option('potential')
                        page.locator('#costAnalytics').evaluate('(el)=>el.open=true')
                        page.locator('#analyticsTab').select_option('efficiency')
                        expect(page.locator('#analyticsCharts .analyticsCard').first).to_be_visible()
                        page.locator('#analyticsTab').select_option('policy')
                        screenshot('upgrade')
                        page.locator('[data-object="connection"]').click()
                        page.locator('#costSearch').fill('Bearberry')
                        expect(page.locator('#costItem option').filter(has_text='Bear Beatdown')).to_have_count(1)
                        go('workspace.html');page.locator('#libraryNew').click()
                        sel=page.locator('#leaderPreset');expect(sel.locator('option').filter(has_text=name)).to_have_count(1)
                        sel.select_option(sel.locator('option').filter(has_text=name).get_attribute('value'))
                        expect(page.locator('[data-field="account.leader"]')).to_have_value('81')
                        screenshot('squad')
                        go('ruins.html');select_profile();expect(page.locator('#ruinsRank')).to_have_value('81')
                        screenshot('ruins')
                        assert not errors,errors
                        print('PASS:',mode,'named account round trip, research, Bear connection, analytics, squad, ruins')
                    except Exception:
                        screenshot('failure');print('Page errors:',errors);raise
                    finally:ctx.close()
                browser.close()
        finally:http.shutdown();http.server_close()
if __name__=='__main__':main()
