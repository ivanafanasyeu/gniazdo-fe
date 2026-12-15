# Possible user  based on mocks and an app idea


# User & Account
As reviews can be left only by registered users, otherwise it makes not a lot of sense.
View is available to any unregistered user.

```
Any page (return_url) -->
--> Registration form (less data as possible, check user model)
--> email verification (kafka?) I think we can avoid waiting step in case of delivery error, etc.
--> return_url
```

# Homepage
homepage.png

- What is app about + cta (view buildings, rate)

# Browse
- search with buildings (map, list) with strict filter by country & city (in case of map, only country, area is growing with zooming)
--> click building page (view, add review)

If building not exist for review, another colour. Grey probably.
Clicking on map or adding a review button (suggest address) --> with address when review is posted building is colourful, so it's observable it has a review. Colour (question, should be based on rating, or theme). Probably rating, when map will be populated so it's visible.


# Core User flows:
### I want to leave a review:
1. Open app
2. Click add review
3. IF (not signed in) --> sign in --> IF (not registered) --> register --> ELSE (sign in and redirect)
4. Create review page
5. Review is published at once. If the text has an email address or phone number, only the author sees it until they remove that

### I want to check the building I am going to live
1. Open app
2. Browse
3. Search for address (autosuggest with browser tool, ask each time) / IF map (suggest location)
4. Click on building
5. Check ratings


### I want to check the district I am going to live (ONLY PC or not???)
1. Open app
2. Browse with map view
3. Observe (so colour of building based on rating would be a good idea)

Q: should I support map on mobile phone?