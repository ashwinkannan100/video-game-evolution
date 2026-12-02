# The Evolution of Video Games

An interactive DSC 106 visual explanation of video game sales by release year, platform, genre, publisher, and region. The site uses D3.js v7 and the supplied VGChartz CSV.

## Preview locally

From this directory, run `python3 -m http.server 8000` and open http://localhost:8000/. The page fetches the CSV over HTTP and loads the included D3 library.

## Publish on GitHub Pages

1. Add the contents of this directory to the root of a GitHub repository, including the hidden `.nojekyll` file.
2. In **Settings → Pages**, choose **Deploy from a branch**, then select **main** and **/ (root)**. Save.
3. Open the Pages URL after the deployment succeeds and check that the charts and story interactions load.

[GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Dataset](https://www.kaggle.com/datasets/gregorut/videogamesales)
