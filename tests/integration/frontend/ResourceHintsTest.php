<?php

/*
 * This file is part of ianm/htmlhead.
 *
 * Copyright (c) IanM.
 *
 * For the full copyright and license information, please view the LICENSE.md
 * file that was distributed with this source code.
 *
 */

namespace IanM\HtmlHead\Tests\integration\frontend;

use Flarum\Testing\integration\RetrievesAuthorizedUsers;
use Flarum\Testing\integration\TestCase;
use IanM\HtmlHead\CacheRebuilder;
use Illuminate\Contracts\Cache\Repository as Cache;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;

class ResourceHintsTest extends TestCase
{
    use RetrievesAuthorizedUsers;

    private const PRECONNECT = '<link rel="preconnect" href="https://ads.example.com">';
    private const CORS_PRECONNECT = '<link rel="preconnect" href="https://ads.example.com" crossorigin>';
    private const DNS_PREFETCH = '<link rel="dns-prefetch" href="https://ads.example.com">';

    protected function setUp(): void
    {
        parent::setUp();

        $this->extension('ianm-html-head');
    }

    private function item(string $type, array $attributes, string $location = 'head', array $pages = ['forum'], bool $active = true): array
    {
        return [
            'description' => $type,
            'header'      => '',
            'active'      => $active,
            'type'        => $type,
            'location'    => $location,
            'pages'       => json_encode($pages),
            'sort_order'  => 0,
            'attributes'  => json_encode($attributes),
        ];
    }

    private function raw(string $html, string $location = 'head', array $pages = ['forum'], bool $active = true): array
    {
        return $this->item('raw', ['content' => $html], $location, $pages, $active);
    }

    private function ad(int $format, string $location): array
    {
        return $this->raw('<div id="ad-'.$format.'"><script async src="https://ads.example.com/gen.js?type='.$format.'"></script></div>', $location);
    }

    private function render(array $items, string $path = '/'): string
    {
        $this->prepareDatabase([
            'html_headers' => array_map(fn (array $item, int $i) => ['id' => $i + 1] + $item, $items, array_keys($items)),
        ]);

        // The rendered items are cached forever, so a cache left by an earlier test would hide these rows.
        $this->app()->getContainer()->make(CacheRebuilder::class)->rebuild();

        $response = $this->send($this->request('GET', $path, ['authenticatedAs' => 1]));

        $this->assertEquals(200, $response->getStatusCode());

        return (string) $response->getBody();
    }

    #[Test]
    public function items_sharing_an_origin_get_one_hint_before_any_of_them()
    {
        $html = $this->render([$this->ad(1, 'head'), $this->ad(2, 'foot'), $this->ad(3, 'foot')]);

        $this->assertSame(1, substr_count($html, 'rel="preconnect" href="https://ads.example.com"'));
        $this->assertSame(1, substr_count($html, self::DNS_PREFETCH));
        $this->assertLessThan(strpos($html, '<div id="ad-1">'), strpos($html, 'rel="preconnect" href="https://ads.example.com"'));
        $this->assertSame(3, substr_count($html, 'https://ads.example.com/gen.js'));
    }

    /**
     * @return array<string, array{array<int, mixed>, bool}>
     */
    public static function resources(): array
    {
        $src = 'https://ads.example.com/file';

        return [
            'script'                          => [['script', ['src' => $src]], false],
            'script with crossorigin'         => [['script', ['src' => $src, 'crossorigin' => 'anonymous']], true],
            'module script'                   => [['script', ['src' => $src, 'module' => true]], true],
            'stylesheet'                      => [['link', ['rel' => 'stylesheet', 'href' => $src]], false],
            'stylesheet with crossorigin'     => [['link', ['rel' => 'stylesheet', 'href' => $src, 'crossorigin' => 'anonymous']], true],
            'preloaded font'                  => [['link', ['rel' => 'preload', 'as' => 'font', 'href' => $src, 'crossorigin' => 'anonymous']], true],
            'modulepreload'                   => [['link', ['rel' => 'modulepreload', 'href' => $src]], true],
            'raw script'                      => [['raw', ['content' => "<script async src=\"$src\"></script>"]], false],
            'raw script with crossorigin'     => [['raw', ['content' => "<script src=\"$src\" crossorigin></script>"]], true],
            'raw module script, any case'     => [['raw', ['content' => "<script type=\"MODULE\" src=\"$src\"></script>"]], true],
            'raw script with use-credentials' => [['raw', ['content' => "<script src=\"$src\" crossorigin=\"use-credentials\"></script>"]], false],
        ];
    }

    /**
     * Browsers keep separate connections for requests with and without credentials,
     * so a hint of the other kind opens a connection that goes unused.
     */
    #[Test]
    #[DataProvider('resources')]
    public function the_preconnect_matches_how_the_resource_is_requested(array $item, bool $cors)
    {
        $html = $this->render([$this->item(...$item)]);

        $this->assertSame($cors ? 0 : 1, substr_count($html, self::PRECONNECT));
        $this->assertSame($cors ? 1 : 0, substr_count($html, self::CORS_PRECONNECT));
        $this->assertSame(1, substr_count($html, self::DNS_PREFETCH));
    }

    #[Test]
    public function an_origin_requested_both_ways_gets_a_preconnect_for_each()
    {
        $html = $this->render([
            $this->item('script', ['src' => 'https://ads.example.com/a.js']),
            $this->item('script', ['src' => 'https://ads.example.com/b.js', 'module' => true]),
        ]);

        $this->assertSame(1, substr_count($html, self::PRECONNECT));
        $this->assertSame(1, substr_count($html, self::CORS_PRECONNECT));
        $this->assertSame(1, substr_count($html, self::DNS_PREFETCH));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function ownHints(): array
    {
        return [
            'preconnect'               => ['<link rel="preconnect" href="https://ads.example.com/">'],
            'dns-prefetch'             => ['<link rel="dns-prefetch" href="https://ads.example.com">'],
            'both in one tag'          => ['<link rel="dns-prefetch preconnect" href="https://ads.example.com">'],
        ];
    }

    #[Test]
    #[DataProvider('ownHints')]
    public function an_origin_the_admin_added_a_hint_for_gets_no_automatic_ones(string $hint)
    {
        $html = $this->render([$this->ad(1, 'head'), $this->raw($hint, 'foot')]);

        $this->assertStringContainsString($hint, $html);
        $this->assertSame(1, substr_count($html, 'rel="preconnect" href="https://ads.example.com') + substr_count($html, 'dns-prefetch'));
    }

    #[Test]
    public function an_inactive_hint_or_one_for_the_other_frontend_does_not_count()
    {
        $html = $this->render([
            $this->ad(1, 'head'),
            $this->raw('<link rel="preconnect" href="https://ads.example.com/inactive">', active: false),
            $this->raw('<link rel="preconnect" href="https://ads.example.com/admin">', pages: ['admin']),
        ]);

        $this->assertSame(1, substr_count($html, self::PRECONNECT));
    }

    #[Test]
    public function a_frontend_gets_no_hints_for_items_not_applied_to_it()
    {
        $items = [$this->ad(1, 'head')];

        $this->assertStringNotContainsString('https://ads.example.com', $this->render($items, '/admin'));
    }

    #[Test]
    public function the_hint_keeps_the_port()
    {
        $html = $this->render([$this->raw('<script src="https://ads.example.com:8443/a.js"></script>')]);

        $this->assertStringContainsString('<link rel="preconnect" href="https://ads.example.com:8443">', $html);
        $this->assertStringContainsString('<link rel="dns-prefetch" href="https://ads.example.com:8443">', $html);
    }

    #[Test]
    public function items_cached_by_an_earlier_version_are_rebuilt()
    {
        $this->prepareDatabase(['html_headers' => [['id' => 1] + $this->ad(1, 'head')]]);

        $cache = $this->app()->getContainer()->make(Cache::class);
        $this->app()->getContainer()->make(CacheRebuilder::class)->invalidate();

        foreach (['head', 'foot'] as $location) {
            $cache->forever("active_html_headers.$location", [
                ['html' => '<!-- cached -->', 'preconnect_origins' => ['https://ads.example.com'], 'pages' => ['forum'], 'meta' => null],
            ]);
        }

        $html = (string) $this->send($this->request('GET', '/'))->getBody();

        $this->assertSame(1, substr_count($html, self::PRECONNECT));
        $this->assertStringContainsString('<div id="ad-1">', $html);
    }

    #[Test]
    public function hints_for_footer_items_come_before_the_stylesheet()
    {
        $html = $this->render([$this->ad(1, 'foot')]);
        $stylesheet = strpos($html, '<link rel="stylesheet"');

        $this->assertNotFalse($stylesheet);
        $this->assertLessThan($stylesheet, strpos($html, self::PRECONNECT));
        $this->assertLessThan($stylesheet, strpos($html, self::DNS_PREFETCH));
    }

    #[Test]
    public function spellings_of_one_origin_share_a_hint()
    {
        $html = $this->render([
            $this->raw('<script src="https://ads.example.com/a.js"></script>'),
            $this->raw('<script src="HTTPS://Ads.Example.com:443/b.js"></script>'),
        ]);

        $this->assertSame(1, substr_count($html, 'rel="preconnect"'));
        $this->assertSame(1, substr_count($html, self::PRECONNECT));
    }

    #[Test]
    public function the_forums_own_origin_gets_no_hint_with_its_default_port()
    {
        $html = $this->render([$this->raw('<script src="http://localhost:80/a.js"></script>')]);

        $this->assertStringNotContainsString('rel="preconnect"', $html);
    }

    #[Test]
    public function a_protocol_relative_url_uses_the_forums_scheme()
    {
        $html = $this->render([$this->raw('<script src="//ads.example.com/a.js"></script>')]);

        $this->assertStringContainsString('<link rel="preconnect" href="http://ads.example.com">', $html);
    }
}
