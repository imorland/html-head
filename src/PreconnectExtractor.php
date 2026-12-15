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

namespace IanM\HtmlHead;

use Flarum\Foundation\Config;
use InvalidArgumentException;
use Laminas\Diactoros\Uri;
use Psr\Http\Message\UriInterface;

/**
 * Finds the cross-origin connections a rendered item needs, for resource hints.
 *
 * Called at save time (via CacheRebuilder), never on the hot request path.
 */
class PreconnectExtractor
{
    /**
     * Rel values that warrant a preconnect hint for cross-origin hrefs.
     */
    private const PRECONNECT_RELS = ['preload', 'stylesheet', 'modulepreload'];

    private const HINT_RELS = ['preconnect', 'dns-prefetch'];

    public function __construct(private readonly Config $config)
    {
    }

    /**
     * `hinted` lists the origins the item is itself a hint for.
     *
     * @return array{connections: array<int, array{origin: string, cors: bool}>, hinted: string[]}
     */
    public function extract(string $html): array
    {
        $doc = new \DOMDocument();
        @$doc->loadHTML(
            '<?xml encoding="utf-8"?>'.$html,
            LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD | LIBXML_NOERROR | LIBXML_NOWARNING
        );

        $connections = [];
        $hinted = [];

        foreach ($doc->getElementsByTagName('link') as $el) {
            $rel = strtolower(trim($el->getAttribute('rel')));

            if (array_intersect(preg_split('/\s+/', $rel) ?: [], self::HINT_RELS)) {
                $hinted[] = $this->crossOrigin($el->getAttribute('href'));
            }

            if (in_array($rel, self::PRECONNECT_RELS, true)) {
                $connections[] = $this->connection($el->getAttribute('href'), $el, $rel === 'modulepreload');
            }
        }

        foreach ($doc->getElementsByTagName('script') as $el) {
            $connections[] = $this->connection($el->getAttribute('src'), $el, strtolower(trim($el->getAttribute('type'))) === 'module');
        }

        return [
            'connections' => array_values(array_filter($connections)),
            'hinted'      => array_values(array_filter($hinted)),
        ];
    }

    /**
     * Browsers use a separate connection for requests without credentials (modules and
     * anonymous crossorigin), which only a preconnect with crossorigin opens.
     *
     * @return array{origin: string, cors: bool}|null
     */
    private function connection(string $url, \DOMElement $el, bool $module): ?array
    {
        $origin = $this->crossOrigin($url);

        if ($origin === null) {
            return null;
        }

        $cors = ($module || $el->hasAttribute('crossorigin'))
            && strtolower($el->getAttribute('crossorigin')) !== 'use-credentials';

        return ['origin' => $origin, 'cors' => $cors];
    }

    private function crossOrigin(string $url): ?string
    {
        $forum = $this->config->url();

        try {
            $uri = new Uri(trim($url));
        } catch (InvalidArgumentException) {
            return null;
        }

        if ($uri->getHost() === '') {
            return null; // relative URL = same-origin
        }

        if ($uri->getScheme() === '') {
            $uri = $uri->withScheme($forum->getScheme());
        }

        $origin = $this->origin($uri);

        return $origin !== $this->origin($forum) ? $origin : null;
    }

    private function origin(UriInterface $uri): string
    {
        $port = $uri->getPort(); // null for the scheme's default

        return $uri->getScheme().'://'.$uri->getHost().($port !== null ? ":$port" : '');
    }
}
